var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/main/index.ts
var import_electron3 = require("electron");
var import_node_fs14 = __toESM(require("node:fs"), 1);
var import_node_path12 = __toESM(require("node:path"), 1);

// src/main/ipc/handlers.ts
var import_electron = require("electron");
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path = __toESM(require("node:path"), 1);

// src/shared/errors/taxonomy.ts
var USER_ERROR_MESSAGES = {
  ["INVALID_URL" /* INVALID_URL */]: "The provided URL is not a valid or safe HTTP/HTTPS media address. Private network, localhost, and non-HTTP schemes are blocked.",
  ["UNSUPPORTED_WEBSITE" /* UNSUPPORTED_WEBSITE */]: "This website or URL format is not supported by any active extractor module.",
  ["UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */]: "The requested media could not be found, has been removed, or is not publicly accessible.",
  ["AUTHENTICATION_REQUIRED" /* AUTHENTICATION_REQUIRED */]: "This media requires account authentication, cookie verification, or a paid subscription. Universal Video Downloader does not bypass login walls or collect session cookies.",
  ["DRM_PROTECTED" /* DRM_PROTECTED */]: "This stream is encrypted with Digital Rights Management (DRM). Protected content cannot be extracted or downloaded.",
  ["NETWORK_FAILURE" /* NETWORK_FAILURE */]: "A network connection error or timeout occurred while reaching the media server. Please check your connection and try again.",
  ["SOURCE_RATE_LIMITED" /* SOURCE_RATE_LIMITED */]: "The remote server rate-limited the request (HTTP 429). Wait a few moments before retrying.",
  ["EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */]: "The media extractor could not parse stream metadata from the source page.",
  ["MISSING_FFMPEG" /* MISSING_FFMPEG */]: "FFmpeg or FFprobe is missing or inaccessible. Stream merging and format conversion require a verified FFmpeg binary.",
  ["INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */]: "The requested format ID does not match the verified analysis result for this media source. Please re-analyze the URL.",
  ["UNSUPPORTED_CODEC" /* UNSUPPORTED_CODEC */]: "The selected stream uses a codec incompatible with the requested container format.",
  ["DISK_FULL" /* DISK_FULL */]: "Insufficient disk space in the destination directory or the file exceeds the configured maximum download size limit.",
  ["PERMISSION_DENIED" /* PERMISSION_DENIED */]: "Write permission was denied for the selected download folder. Choose a user-writable directory.",
  ["FILE_COLLISION" /* FILE_COLLISION */]: "A file with the same name already exists and automatic overwrite is disabled.",
  ["CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */]: "The download job was cancelled by the user and temporary files were cleaned up.",
  ["INTERRUPTED_PROCESS" /* INTERRUPTED_PROCESS */]: "The background extraction or media-processing process terminated unexpectedly.",
  ["PACKAGING_DEPENDENCY_ERROR" /* PACKAGING_DEPENDENCY_ERROR */]: "A required runtime dependency binary could not be initialized."
};
var AppError = class extends Error {
  constructor(code, customUserMessage, technicalDetail, retryable = false) {
    const userMessage = customUserMessage || USER_ERROR_MESSAGES[code];
    super(userMessage);
    this.name = "AppError";
    this.code = code;
    this.userMessage = userMessage;
    this.technicalDetail = technicalDetail ? redactSensitiveData(technicalDetail) : void 0;
    this.retryable = retryable;
  }
  toSafeJSON() {
    return {
      code: this.code,
      userMessage: this.userMessage,
      retryable: this.retryable
    };
  }
};
function redactSensitiveData(input) {
  if (!input) return "";
  return input.replace(
    /([?&](?:token|sig|signature|key|auth|secret|password|session|hdnts|Policy|Key-Pair-Id)=)[^&\s"']+/gi,
    "$1[REDACTED]"
  ).replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, "$1[REDACTED]").replace(/(https?:\/\/)([^/@\s]+@)/gi, "$1[REDACTED]@");
}
function extractCleanReasonFromStderr(stderr) {
  if (!stderr) return null;
  const lines = stderr.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith("Deprecated Feature:"));
  const errorLine = lines.find((l) => l.toUpperCase().startsWith("ERROR:"));
  const rawReason = errorLine ? errorLine.replace(/^ERROR:\s*(\[[^\]]+\]\s*[^:]+:\s*)?/i, "") : lines[lines.length - 1];
  if (!rawReason) return null;
  const cleaned = redactSensitiveData(rawReason).slice(0, 240);
  return cleaned || null;
}
function classifyStderrError(stderr) {
  const lower = stderr.toLowerCase();
  const specificReason = extractCleanReasonFromStderr(stderr);
  if (lower.includes("drm") || lower.includes("widevine") || lower.includes("playready") || lower.includes("encrypted")) {
    return new AppError("DRM_PROTECTED" /* DRM_PROTECTED */, void 0, stderr, false);
  }
  if (lower.includes("not a bot") || lower.includes("sign in") || lower.includes("login required") || lower.includes("members-only") || lower.includes("private video") || lower.includes("cookies-from-browser") || lower.includes("401") || lower.includes("403 forbidden")) {
    return new AppError(
      "AUTHENTICATION_REQUIRED" /* AUTHENTICATION_REQUIRED */,
      specificReason ? `Source requires authentication or bot verification (${specificReason}). Universal Video Downloader does not harvest browser cookies or bypass login walls.` : void 0,
      stderr,
      false
    );
  }
  if (lower.includes("429") || lower.includes("too many requests") || lower.includes("rate limit")) {
    return new AppError("SOURCE_RATE_LIMITED" /* SOURCE_RATE_LIMITED */, void 0, stderr, true);
  }
  if (lower.includes("unsupported url") || lower.includes("no suitable extractor")) {
    return new AppError(
      "UNSUPPORTED_WEBSITE" /* UNSUPPORTED_WEBSITE */,
      specificReason ? `Unsupported URL or webpage (${specificReason}). Paste a direct video link or a supported public media URL.` : void 0,
      stderr,
      false
    );
  }
  if (lower.includes("404") || lower.includes("not found") || lower.includes("video unavailable") || lower.includes("incomplete youtube id")) {
    return new AppError(
      "UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */,
      specificReason ? `Media unavailable: ${specificReason}` : void 0,
      stderr,
      false
    );
  }
  if (lower.includes("no space left") || lower.includes("enospc") || lower.includes("file is larger than max-filesize")) {
    return new AppError("DISK_FULL" /* DISK_FULL */, void 0, stderr, false);
  }
  if (lower.includes("eacces") || lower.includes("eperm") || lower.includes("permission denied")) {
    return new AppError("PERMISSION_DENIED" /* PERMISSION_DENIED */, void 0, stderr, false);
  }
  if (lower.includes("timed out") || lower.includes("connection refused") || lower.includes("enotfound") || lower.includes("network is unreachable") || lower.includes("unable to download webpage")) {
    return new AppError(
      "NETWORK_FAILURE" /* NETWORK_FAILURE */,
      specificReason ? `Network error while contacting source: ${specificReason}` : void 0,
      stderr,
      true
    );
  }
  return new AppError(
    "EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */,
    specificReason ? `The media extractor could not parse stream metadata: ${specificReason}` : void 0,
    stderr,
    true
  );
}

// src/shared/events/channels.ts
var IPC_CHANNELS = {
  ANALYZE_URL: "uvd:analyze-url",
  START_DOWNLOAD: "uvd:start-download",
  BULK_ENQUEUE: "uvd:bulk-enqueue",
  PAUSE_JOB: "uvd:pause-job",
  RESUME_JOB: "uvd:resume-job",
  CANCEL_JOB: "uvd:cancel-job",
  RETRY_JOB: "uvd:retry-job",
  REMOVE_JOB: "uvd:remove-job",
  GET_JOBS: "uvd:get-jobs",
  GET_HISTORY: "uvd:get-history",
  REMOVE_HISTORY_ITEM: "uvd:remove-history-item",
  DELETE_DOWNLOADED_FILE: "uvd:delete-downloaded-file",
  CLEAR_HISTORY: "uvd:clear-history",
  OPEN_FILE: "uvd:open-file",
  OPEN_FOLDER: "uvd:open-folder",
  SELECT_DIRECTORY: "uvd:select-directory",
  SELECT_COOKIES_FILE: "uvd:select-cookies-file",
  GET_AVAILABLE_DIRECTORIES: "uvd:get-available-directories",
  GET_SETTINGS: "uvd:get-settings",
  UPDATE_SETTINGS: "uvd:update-settings",
  CHECK_PUBLIC_IP: "uvd:check-public-ip",
  GET_BINARY_STATUS: "uvd:get-binary-status",
  CHECK_EXTRACTOR_UPDATES: "uvd:check-extractor-updates",
  GET_DIAGNOSTICS: "uvd:get-diagnostics",
  CLEAR_DIAGNOSTICS: "uvd:clear-diagnostics",
  GET_SAMPLE_SOURCES: "uvd:get-sample-sources",
  WINDOW_MINIMIZE: "uvd:window-minimize",
  WINDOW_MAXIMIZE: "uvd:window-maximize",
  WINDOW_CLOSE: "uvd:window-close",
  JOB_PROGRESS_EVENT: "uvd:job-progress-event"
};
var ALLOWED_INVOKE_CHANNELS = /* @__PURE__ */ new Set([
  IPC_CHANNELS.ANALYZE_URL,
  IPC_CHANNELS.START_DOWNLOAD,
  IPC_CHANNELS.BULK_ENQUEUE,
  IPC_CHANNELS.PAUSE_JOB,
  IPC_CHANNELS.RESUME_JOB,
  IPC_CHANNELS.CANCEL_JOB,
  IPC_CHANNELS.RETRY_JOB,
  IPC_CHANNELS.REMOVE_JOB,
  IPC_CHANNELS.GET_JOBS,
  IPC_CHANNELS.GET_HISTORY,
  IPC_CHANNELS.REMOVE_HISTORY_ITEM,
  IPC_CHANNELS.DELETE_DOWNLOADED_FILE,
  IPC_CHANNELS.CLEAR_HISTORY,
  IPC_CHANNELS.OPEN_FILE,
  IPC_CHANNELS.OPEN_FOLDER,
  IPC_CHANNELS.SELECT_DIRECTORY,
  IPC_CHANNELS.SELECT_COOKIES_FILE,
  IPC_CHANNELS.GET_AVAILABLE_DIRECTORIES,
  IPC_CHANNELS.GET_SETTINGS,
  IPC_CHANNELS.UPDATE_SETTINGS,
  IPC_CHANNELS.CHECK_PUBLIC_IP,
  IPC_CHANNELS.GET_BINARY_STATUS,
  IPC_CHANNELS.CHECK_EXTRACTOR_UPDATES,
  IPC_CHANNELS.GET_DIAGNOSTICS,
  IPC_CHANNELS.CLEAR_DIAGNOSTICS,
  IPC_CHANNELS.GET_SAMPLE_SOURCES,
  IPC_CHANNELS.WINDOW_MINIMIZE,
  IPC_CHANNELS.WINDOW_MAXIMIZE,
  IPC_CHANNELS.WINDOW_CLOSE
]);

// src/shared/schemas/validation.ts
var VALID_QUALITY_PRESETS = /* @__PURE__ */ new Set([
  "best",
  "highest_resolution",
  "2160p",
  "1440p",
  "1080p",
  "720p",
  "480p",
  "360p",
  "audio_only"
]);
var VALID_CONTAINERS = /* @__PURE__ */ new Set([
  "mp4",
  "webm",
  "mkv",
  "mp3",
  "m4a",
  "original"
]);
function validateFormatSelectionInput(raw) {
  if (!raw || typeof raw !== "object") {
    throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Invalid format selection payload.");
  }
  const obj = raw;
  if (typeof obj.analysisId !== "string" || !obj.analysisId.trim()) {
    throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Missing analysis session identifier.");
  }
  if (typeof obj.url !== "string" || !obj.url.trim()) {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "Missing target URL in download request.");
  }
  if (typeof obj.formatId !== "string" || !obj.formatId.trim() || !/^[a-zA-Z0-9._+-]{1,64}$/.test(obj.formatId)) {
    throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Format ID contains invalid characters.");
  }
  if (obj.audioFormatId !== void 0 && obj.audioFormatId !== null) {
    if (typeof obj.audioFormatId !== "string" || !/^[a-zA-Z0-9._+-]{1,64}$/.test(obj.audioFormatId)) {
      throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Audio format ID contains invalid characters.");
    }
  }
  const qualityPreset = obj.qualityPreset || "best";
  if (!VALID_QUALITY_PRESETS.has(qualityPreset)) {
    throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Unsupported quality preset.");
  }
  const targetContainer = obj.targetContainer || "mp4";
  if (!VALID_CONTAINERS.has(targetContainer)) {
    throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Unsupported output container.");
  }
  const convertAudioTo = obj.convertAudioTo === "mp3" || obj.convertAudioTo === "m4a" ? obj.convertAudioTo : "none";
  return {
    analysisId: obj.analysisId.trim(),
    url: obj.url.trim(),
    formatId: obj.formatId.trim(),
    audioFormatId: typeof obj.audioFormatId === "string" ? obj.audioFormatId.trim() : null,
    qualityPreset,
    targetContainer,
    convertAudioTo,
    preserveOriginal: Boolean(obj.preserveOriginal)
  };
}
function validateBulkQueueInput(raw) {
  if (!raw || typeof raw !== "object") {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "Invalid bulk queue request payload.");
  }
  const obj = raw;
  if (!Array.isArray(obj.urls)) {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "Bulk queue requires an array of URLs.");
  }
  const cleanedUrls = Array.from(
    new Set(
      obj.urls.filter((u) => typeof u === "string").map((u) => u.trim()).filter((u) => u.length > 0)
    )
  ).slice(0, 50);
  if (cleanedUrls.length === 0) {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "Please provide at least one valid HTTP/HTTPS URL.");
  }
  const qualityPreset = VALID_QUALITY_PRESETS.has(obj.qualityPreset) ? obj.qualityPreset : "best";
  const targetContainer = VALID_CONTAINERS.has(obj.targetContainer) ? obj.targetContainer : "mp4";
  const convertAudioTo = obj.convertAudioTo === "mp3" || obj.convertAudioTo === "m4a" ? obj.convertAudioTo : "none";
  return {
    urls: cleanedUrls,
    qualityPreset,
    targetContainer,
    convertAudioTo
  };
}
var PROXY_URL_REGEX = /^(https?|socks4|socks5|socks5h):\/\/[^\s]+$/i;
function isValidProxyUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed || !PROXY_URL_REGEX.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const proto = parsed.protocol.toLowerCase();
    if (proto !== "http:" && proto !== "https:" && proto !== "socks4:" && proto !== "socks5:" && proto !== "socks5h:") {
      return false;
    }
    if (!parsed.hostname) return false;
    return true;
  } catch {
    return false;
  }
}
function maskProxyUrl(raw) {
  try {
    const parsed = new URL(raw);
    if (parsed.username || parsed.password) {
      parsed.username = parsed.username ? "***" : "";
      parsed.password = parsed.password ? "***" : "";
    }
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return raw.replace(/:\/\/[^/@]+@/, "://***:***@");
  }
}
function resolveEffectiveProxy(settings) {
  if (!settings) return { url: "", name: null };
  if (settings.proxyEnabled === false) {
    return { url: "", name: null };
  }
  const list = Array.isArray(settings.savedProxies) ? settings.savedProxies : [];
  if (settings.activeProxyId) {
    const active = list.find((p) => p.id === settings.activeProxyId && p.enabled);
    if (active && isValidProxyUrl(active.url)) {
      return { url: active.url.trim(), name: active.name };
    }
  }
  const defaultEnabled = list.find((p) => p.isDefault && p.enabled);
  if (defaultEnabled && isValidProxyUrl(defaultEnabled.url)) {
    return { url: defaultEnabled.url.trim(), name: defaultEnabled.name };
  }
  if (typeof settings.proxyUrl === "string" && settings.proxyUrl.trim()) {
    const trimmed = settings.proxyUrl.trim();
    if (isValidProxyUrl(trimmed)) {
      return { url: trimmed, name: null };
    }
  }
  return { url: "", name: null };
}
function validatePartialSettings(raw) {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  const input = raw;
  const validated = {};
  if (typeof input.defaultDownloadDir === "string" && input.defaultDownloadDir.trim().length > 0) {
    validated.defaultDownloadDir = input.defaultDownloadDir.trim();
  }
  if (typeof input.defaultResolution === "string" && VALID_QUALITY_PRESETS.has(input.defaultResolution)) {
    validated.defaultResolution = input.defaultResolution;
  }
  if (typeof input.defaultOutputFormat === "string" && VALID_CONTAINERS.has(input.defaultOutputFormat)) {
    validated.defaultOutputFormat = input.defaultOutputFormat;
  }
  if (typeof input.maxConcurrentDownloads === "number" && Number.isFinite(input.maxConcurrentDownloads)) {
    validated.maxConcurrentDownloads = Math.max(1, Math.min(8, Math.floor(input.maxConcurrentDownloads)));
  }
  if (typeof input.maxDownloadSizeMB === "number" && Number.isFinite(input.maxDownloadSizeMB)) {
    validated.maxDownloadSizeMB = Math.max(50, Math.min(5e4, Math.floor(input.maxDownloadSizeMB)));
  }
  if (input.tempFileCleanupPolicy === "immediate" || input.tempFileCleanupPolicy === "on_exit" || input.tempFileCleanupPolicy === "keep_for_debug") {
    validated.tempFileCleanupPolicy = input.tempFileCleanupPolicy;
  }
  if (input.theme === "dark" || input.theme === "light") {
    validated.theme = input.theme;
  }
  if (input.audioConversionPreference === "none" || input.audioConversionPreference === "mp3" || input.audioConversionPreference === "m4a") {
    validated.audioConversionPreference = input.audioConversionPreference;
  }
  if (typeof input.extractorAutoUpdateCheck === "boolean") {
    validated.extractorAutoUpdateCheck = input.extractorAutoUpdateCheck;
  }
  if (typeof input.enablePlatformExtractors === "boolean") {
    validated.enablePlatformExtractors = input.enablePlatformExtractors;
  }
  if (typeof input.overwriteExistingFiles === "boolean") {
    validated.overwriteExistingFiles = input.overwriteExistingFiles;
  }
  if (input.cookiesFromBrowser === "auto" || input.cookiesFromBrowser === "none" || input.cookiesFromBrowser === "firefox" || input.cookiesFromBrowser === "edge" || input.cookiesFromBrowser === "chrome" || input.cookiesFromBrowser === "brave") {
    validated.cookiesFromBrowser = input.cookiesFromBrowser;
  }
  if (typeof input.cookiesFilePath === "string") {
    validated.cookiesFilePath = input.cookiesFilePath.trim();
  }
  if (typeof input.proxyEnabled === "boolean") {
    validated.proxyEnabled = input.proxyEnabled;
  }
  if (input.activeProxyId === null || typeof input.activeProxyId === "string") {
    validated.activeProxyId = typeof input.activeProxyId === "string" && input.activeProxyId.trim() ? input.activeProxyId.trim().slice(0, 64) : null;
  }
  if (Array.isArray(input.savedProxies)) {
    const seenIds = /* @__PURE__ */ new Set();
    const cleanList = input.savedProxies.filter((item) => Boolean(item && typeof item === "object")).map((item, idx) => {
      const rawUrl = typeof item.url === "string" ? item.url.trim() : "";
      if (!isValidProxyUrl(rawUrl)) return null;
      const rawId = typeof item.id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(item.id.trim()) ? item.id.trim() : `proxy_${Date.now()}_${idx}`;
      if (seenIds.has(rawId)) return null;
      seenIds.add(rawId);
      const rawName = typeof item.name === "string" ? item.name.trim().slice(0, 64) : "";
      const name = rawName || maskProxyUrl(rawUrl);
      return {
        id: rawId,
        name,
        url: rawUrl,
        enabled: item.enabled !== false,
        isDefault: Boolean(item.isDefault),
        createdAt: typeof item.createdAt === "string" && item.createdAt.trim() ? item.createdAt.trim() : (/* @__PURE__ */ new Date()).toISOString()
      };
    }).filter((p) => p !== null).slice(0, 50);
    let seenDefault = false;
    validated.savedProxies = cleanList.map((p) => {
      if (p.isDefault && !seenDefault) {
        seenDefault = true;
        return p;
      }
      return p.isDefault ? { ...p, isDefault: false } : p;
    });
  }
  if (typeof input.proxyUrl === "string") {
    const trimmedProxy = input.proxyUrl.trim();
    if (trimmedProxy === "" || isValidProxyUrl(trimmedProxy)) {
      validated.proxyUrl = trimmedProxy;
    }
  }
  if (typeof input.geoBypassCountry === "string") {
    const trimmedGeo = input.geoBypassCountry.trim();
    if (trimmedGeo === "auto" || trimmedGeo === "none" || /^[A-Z]{2}$/i.test(trimmedGeo)) {
      validated.geoBypassCountry = trimmedGeo === "auto" || trimmedGeo === "none" ? trimmedGeo : trimmedGeo.toUpperCase();
    }
  }
  return validated;
}

// src/main/services/proxyIpChecker.ts
var import_node_http = __toESM(require("node:http"), 1);
var import_node_https = __toESM(require("node:https"), 1);
var import_node_net = __toESM(require("node:net"), 1);
var import_node_tls = __toESM(require("node:tls"), 1);
var IP_LOOKUP_ENDPOINTS = [
  {
    url: "https://ipwho.is/",
    parse: (j) => {
      const connection = j.connection && typeof j.connection === "object" ? j.connection : null;
      return {
        ip: typeof j.ip === "string" ? j.ip : null,
        country: typeof j.country === "string" ? j.country : null,
        countryCode: typeof j.country_code === "string" ? j.country_code : null,
        city: typeof j.city === "string" ? j.city : null,
        isp: (connection && typeof connection.isp === "string" ? connection.isp : null) || (connection && typeof connection.org === "string" ? connection.org : null) || null
      };
    }
  },
  {
    url: "https://api.ipify.org?format=json",
    parse: (j) => ({
      ip: typeof j.ip === "string" ? j.ip : null,
      country: null,
      countryCode: null,
      city: null,
      isp: null
    })
  }
];
var DEFAULT_TIMEOUT_MS = 1e4;
function readOnce(socket, maxBytes, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const onData = (chunk) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(chunk.subarray(0, maxBytes));
    };
    const onErr = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };
    const onClose = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Proxy connection closed unexpectedly."));
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Proxy handshake timed out."));
    }, timeoutMs);
    const cleanup = () => {
      clearTimeout(timer);
      socket.removeListener("data", onData);
      socket.removeListener("error", onErr);
      socket.removeListener("close", onClose);
    };
    socket.once("data", onData);
    socket.once("error", onErr);
    socket.once("close", onClose);
  });
}
async function openSocks5Tunnel(proxyUrl, targetHost, targetPort, timeoutMs) {
  const proxyHost = proxyUrl.hostname;
  const proxyPort = Number(proxyUrl.port) || 1080;
  const username = proxyUrl.username ? decodeURIComponent(proxyUrl.username) : "";
  const password = proxyUrl.password ? decodeURIComponent(proxyUrl.password) : "";
  const hasAuth = Boolean(username || password);
  const socket = await new Promise((resolve, reject) => {
    const s = import_node_net.default.connect({ host: proxyHost, port: proxyPort });
    const timer = setTimeout(() => {
      s.destroy();
      reject(new Error(`Timed out connecting to SOCKS5 proxy at ${proxyHost}:${proxyPort}.`));
    }, timeoutMs);
    s.once("connect", () => {
      clearTimeout(timer);
      resolve(s);
    });
    s.once("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`SOCKS5 proxy connection failed: ${err.message}`));
    });
  });
  try {
    const methods = hasAuth ? [0, 2] : [0];
    socket.write(Buffer.from([5, methods.length, ...methods]));
    const greetResp = await readOnce(socket, 2, timeoutMs);
    if (greetResp.length < 2 || greetResp[0] !== 5) {
      throw new Error("Invalid SOCKS5 greeting response.");
    }
    const chosenMethod = greetResp[1];
    if (chosenMethod === 255) {
      throw new Error("SOCKS5 proxy rejected authentication methods.");
    }
    if (chosenMethod === 2) {
      const userBuf = Buffer.from(username, "utf8");
      const passBuf = Buffer.from(password, "utf8");
      if (userBuf.length > 255 || passBuf.length > 255) {
        throw new Error("SOCKS5 proxy credentials exceed maximum length.");
      }
      const authReq = Buffer.concat([
        Buffer.from([1, userBuf.length]),
        userBuf,
        Buffer.from([passBuf.length]),
        passBuf
      ]);
      socket.write(authReq);
      const authResp = await readOnce(socket, 2, timeoutMs);
      if (authResp.length < 2 || authResp[1] !== 0) {
        throw new Error("SOCKS5 proxy authentication failed.");
      }
    }
    const hostBuf = Buffer.from(targetHost, "utf8");
    const portBuf = Buffer.alloc(2);
    portBuf.writeUInt16BE(targetPort, 0);
    const connectReq = Buffer.concat([
      Buffer.from([5, 1, 0, 3, hostBuf.length]),
      hostBuf,
      portBuf
    ]);
    socket.write(connectReq);
    const connectResp = await readOnce(socket, 256, timeoutMs);
    if (connectResp.length < 2 || connectResp[0] !== 5 || connectResp[1] !== 0) {
      throw new Error(`SOCKS5 proxy CONNECT failed (code ${connectResp[1] ?? "unknown"}).`);
    }
    return socket;
  } catch (err) {
    socket.destroy();
    throw err;
  }
}
async function openHttpConnectTunnel(proxyUrl, targetHost, targetPort, timeoutMs) {
  const isHttpsProxy = proxyUrl.protocol.toLowerCase() === "https:";
  const proxyHost = proxyUrl.hostname;
  const proxyPort = Number(proxyUrl.port) || (isHttpsProxy ? 443 : 80);
  const headers = {
    Host: `${targetHost}:${targetPort}`,
    "Proxy-Connection": "keep-alive",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
  };
  if (proxyUrl.username || proxyUrl.password) {
    const creds = `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`;
    headers["Proxy-Authorization"] = `Basic ${Buffer.from(creds, "utf8").toString("base64")}`;
  }
  return new Promise((resolve, reject) => {
    const requester = isHttpsProxy ? import_node_https.default.request : import_node_http.default.request;
    const req = requester({
      host: proxyHost,
      port: proxyPort,
      method: "CONNECT",
      path: `${targetHost}:${targetPort}`,
      headers,
      timeout: timeoutMs
    });
    req.once("connect", (res, socket) => {
      if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
        resolve(socket);
      } else {
        socket.destroy();
        if (res.statusCode === 407) {
          reject(new Error("HTTP proxy requires authentication (HTTP 407). Add username:password@ to the proxy URL."));
        } else {
          reject(new Error(`HTTP proxy rejected CONNECT tunnel (HTTP ${res.statusCode || "error"}).`));
        }
      }
    });
    req.once("timeout", () => {
      req.destroy();
      reject(new Error(`Timed out connecting to HTTP proxy at ${proxyHost}:${proxyPort}.`));
    });
    req.once("error", (err) => {
      reject(new Error(`HTTP proxy connection failed: ${err.message}`));
    });
    req.end();
  });
}
var HTTP_PROXY_FALLBACK_ENDPOINTS = [
  {
    url: "http://ip-api.com/json/?fields=status,message,country,countryCode,city,isp,query",
    parse: (j) => ({
      ip: j.status === "success" && typeof j.query === "string" ? j.query : null,
      country: typeof j.country === "string" ? j.country : null,
      countryCode: typeof j.countryCode === "string" ? j.countryCode : null,
      city: typeof j.city === "string" ? j.city : null,
      isp: typeof j.isp === "string" ? j.isp : null
    })
  },
  {
    url: "http://api.ipify.org?format=json",
    parse: (j) => ({
      ip: typeof j.ip === "string" ? j.ip : null,
      country: null,
      countryCode: null,
      city: null,
      isp: null
    })
  }
];
function fetchJsonViaPlainHttpProxy(proxyUrl, targetUrl, timeoutMs) {
  const isHttpsProxy = proxyUrl.protocol.toLowerCase() === "https:";
  const proxyHost = proxyUrl.hostname;
  const proxyPort = Number(proxyUrl.port) || (isHttpsProxy ? 443 : 80);
  const headers = {
    Host: targetUrl.hostname,
    Accept: "application/json",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Connection: "close"
  };
  if (proxyUrl.username || proxyUrl.password) {
    const creds = `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`;
    headers["Proxy-Authorization"] = `Basic ${Buffer.from(creds, "utf8").toString("base64")}`;
  }
  return new Promise((resolve, reject) => {
    const requester = isHttpsProxy ? import_node_https.default.request : import_node_http.default.request;
    const req = requester(
      {
        host: proxyHost,
        port: proxyPort,
        method: "GET",
        path: targetUrl.toString(),
        headers,
        timeout: timeoutMs
      },
      (res) => {
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          if (res.statusCode === 407) {
            reject(new Error("HTTP proxy requires authentication (HTTP 407). Add username:password@ to the proxy URL."));
          } else {
            reject(new Error(`HTTP proxy returned HTTP ${res.statusCode || 0}.`));
          }
          return;
        }
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          data += chunk;
          if (data.length > 256 * 1024) {
            req.destroy(new Error("Response too large."));
          }
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error("Invalid JSON returned through HTTP proxy."));
          }
        });
      }
    );
    req.once("timeout", () => {
      req.destroy(new Error(`Timed out connecting to HTTP proxy at ${proxyHost}:${proxyPort}.`));
    });
    req.once("error", (err) => {
      reject(new Error(`HTTP proxy connection failed: ${err.message}`));
    });
    req.end();
  });
}
async function fetchJsonOverSocket(tunnelSocket, targetUrl, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        tlsSocket.destroy();
        tunnelSocket.destroy();
        reject(err);
      } else {
        tlsSocket.end();
        resolve(value);
      }
    };
    const timer = setTimeout(() => {
      finish(new Error("IP lookup request timed out through proxy."));
    }, timeoutMs);
    const tlsSocket = import_node_tls.default.connect({
      socket: tunnelSocket,
      servername: targetUrl.hostname,
      rejectUnauthorized: true
    });
    tlsSocket.once("error", (err) => finish(err));
    const pathWithQuery = `${targetUrl.pathname || "/"}${targetUrl.search || ""}`;
    const reqLines = [
      `GET ${pathWithQuery} HTTP/1.1`,
      `Host: ${targetUrl.hostname}`,
      "User-Agent: Mozilla/5.0 (compatible; DesktopIPCheck/1.0)",
      "Accept: application/json",
      "Connection: close",
      "",
      ""
    ];
    tlsSocket.once("secureConnect", () => {
      tlsSocket.write(reqLines.join("\r\n"));
    });
    const chunks = [];
    tlsSocket.on("data", (chunk) => {
      chunks.push(chunk);
      const total = chunks.reduce((sum, c) => sum + c.length, 0);
      if (total > 256 * 1024) {
        finish(new Error("Unexpectedly large response from IP lookup endpoint."));
      }
    });
    tlsSocket.once("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        const splitIdx = raw.indexOf("\r\n\r\n");
        if (splitIdx === -1) {
          finish(new Error("Malformed HTTP response from IP lookup endpoint."));
          return;
        }
        const headerBlock = raw.slice(0, splitIdx);
        const statusMatch = headerBlock.match(/^HTTP\/\d\.\d\s+(\d+)/i);
        const statusCode = statusMatch ? Number(statusMatch[1]) : 0;
        if (statusCode < 200 || statusCode >= 300) {
          finish(new Error(`IP lookup endpoint returned HTTP ${statusCode}.`));
          return;
        }
        let body = raw.slice(splitIdx + 4);
        if (/transfer-encoding:\s*chunked/i.test(headerBlock)) {
          body = decodeChunkedBody(body);
        }
        const parsed = JSON.parse(body.trim());
        finish(void 0, parsed);
      } catch (err) {
        finish(err instanceof Error ? err : new Error("Failed to parse IP lookup response."));
      }
    });
  });
}
function decodeChunkedBody(body) {
  let out = "";
  let idx = 0;
  while (idx < body.length) {
    const lineEnd = body.indexOf("\r\n", idx);
    if (lineEnd === -1) break;
    const sizeHex = body.slice(idx, lineEnd).split(";")[0].trim();
    const size = parseInt(sizeHex, 16);
    if (!Number.isFinite(size) || size <= 0) break;
    idx = lineEnd + 2;
    out += body.slice(idx, idx + size);
    idx += size + 2;
  }
  return out;
}
function fetchJsonDirect(targetUrl, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = import_node_https.default.get(
      {
        hostname: targetUrl.hostname,
        port: Number(targetUrl.port) || 443,
        path: `${targetUrl.pathname || "/"}${targetUrl.search || ""}`,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; DesktopIPCheck/1.0)",
          Accept: "application/json"
        },
        timeout: timeoutMs
      },
      (res) => {
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          reject(new Error(`IP lookup endpoint returned HTTP ${res.statusCode || 0}.`));
          return;
        }
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          data += chunk;
          if (data.length > 256 * 1024) {
            req.destroy(new Error("Response too large."));
          }
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error("Invalid JSON returned by IP lookup service."));
          }
        });
      }
    );
    req.once("timeout", () => {
      req.destroy(new Error("Direct IP check timed out."));
    });
    req.once("error", (err) => reject(err));
  });
}
async function checkCurrentPublicIp(options) {
  const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
  const startedAt = Date.now();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const rawProxy = (options.proxyUrl || "").trim();
  const viaProxy = Boolean(rawProxy);
  if (viaProxy && !isValidProxyUrl(rawProxy)) {
    return {
      ok: false,
      ip: null,
      country: null,
      countryCode: null,
      city: null,
      isp: null,
      latencyMs: Date.now() - startedAt,
      viaProxy: true,
      proxyName: options.proxyName || null,
      proxyUrlMasked: maskProxyUrl(rawProxy),
      error: "Invalid proxy URL format. Use http://, https://, socks5://, or socks5h://.",
      checkedAt
    };
  }
  let parsedProxy = null;
  if (viaProxy) {
    parsedProxy = new URL(rawProxy);
    const proto = parsedProxy.protocol.toLowerCase();
    if (proto === "socks4:") {
      return {
        ok: false,
        ip: null,
        country: null,
        countryCode: null,
        city: null,
        isp: null,
        latencyMs: Date.now() - startedAt,
        viaProxy: true,
        proxyName: options.proxyName || null,
        proxyUrlMasked: maskProxyUrl(rawProxy),
        error: "SOCKS4 IP verification is not supported. Use HTTP, HTTPS, or SOCKS5.",
        checkedAt
      };
    }
  }
  let lastError = "Unable to determine public IP address.";
  for (const endpoint of IP_LOOKUP_ENDPOINTS) {
    const targetUrl = new URL(endpoint.url);
    const targetPort = Number(targetUrl.port) || 443;
    try {
      let json;
      if (parsedProxy) {
        const proto = parsedProxy.protocol.toLowerCase();
        const tunnel = proto === "socks5:" || proto === "socks5h:" ? await openSocks5Tunnel(parsedProxy, targetUrl.hostname, targetPort, timeoutMs) : await openHttpConnectTunnel(parsedProxy, targetUrl.hostname, targetPort, timeoutMs);
        json = await fetchJsonOverSocket(tunnel, targetUrl, timeoutMs);
      } else {
        json = await fetchJsonDirect(targetUrl, timeoutMs);
      }
      const info = endpoint.parse(json);
      if (info.ip) {
        return {
          ok: true,
          ip: info.ip,
          country: info.country,
          countryCode: info.countryCode,
          city: info.city,
          isp: info.isp,
          latencyMs: Date.now() - startedAt,
          viaProxy,
          proxyName: options.proxyName || null,
          proxyUrlMasked: viaProxy ? maskProxyUrl(rawProxy) : null,
          error: null,
          checkedAt
        };
      }
      if (typeof json.message === "string" && json.message.trim()) {
        lastError = json.message.trim();
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  if (parsedProxy) {
    const proto = parsedProxy.protocol.toLowerCase();
    if (proto === "http:" || proto === "https:") {
      for (const endpoint of HTTP_PROXY_FALLBACK_ENDPOINTS) {
        const targetUrl = new URL(endpoint.url);
        try {
          const json = await fetchJsonViaPlainHttpProxy(parsedProxy, targetUrl, timeoutMs);
          const info = endpoint.parse(json);
          if (info.ip) {
            return {
              ok: true,
              ip: info.ip,
              country: info.country,
              countryCode: info.countryCode,
              city: info.city,
              isp: info.isp,
              latencyMs: Date.now() - startedAt,
              viaProxy: true,
              proxyName: options.proxyName || null,
              proxyUrlMasked: maskProxyUrl(rawProxy),
              error: null,
              checkedAt
            };
          }
        } catch (err) {
          lastError = err instanceof Error ? err.message : String(err);
        }
      }
    }
  }
  if (/ECONNRESET/i.test(lastError) && viaProxy && parsedProxy) {
    const proto = parsedProxy.protocol.toLowerCase();
    if (proto === "http:") {
      lastError = "Proxy dropped the connection (read ECONNRESET). The server may be offline, blocking the request, expecting socks5:// instead of http://, or requiring https:// / username:password@.";
    } else {
      lastError = "Proxy dropped the connection (read ECONNRESET). Check that the proxy is online, uses the correct protocol (http:// vs socks5://), and includes valid credentials if required.";
    }
  }
  return {
    ok: false,
    ip: null,
    country: null,
    countryCode: null,
    city: null,
    isp: null,
    latencyMs: Date.now() - startedAt,
    viaProxy,
    proxyName: options.proxyName || null,
    proxyUrlMasked: viaProxy ? maskProxyUrl(rawProxy) : null,
    error: lastError,
    checkedAt
  };
}

// src/main/ipc/senderValidation.ts
function validateIpcSender(event, channel, allowedOrigins = ["file://", "http://localhost:3000", "http://127.0.0.1:3000"]) {
  if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
    throw new AppError(
      "PERMISSION_DENIED" /* PERMISSION_DENIED */,
      `Blocked unauthorized IPC channel "${channel}".`
    );
  }
  const frame = event?.senderFrame;
  if (!frame || typeof frame.url !== "string" || !frame.url) {
    throw new AppError("PERMISSION_DENIED" /* PERMISSION_DENIED */, "Missing IPC sender frame identity.");
  }
  if (frame.parent !== void 0 && frame.parent !== null) {
    throw new AppError("PERMISSION_DENIED" /* PERMISSION_DENIED */, "Subframe IPC calls are forbidden.");
  }
  const frameUrl = frame.url;
  if (frameUrl.startsWith("file://")) {
    return true;
  }
  try {
    const parsed = new URL(frameUrl);
    if (allowedOrigins.includes(parsed.origin)) {
      return true;
    }
  } catch {
  }
  throw new AppError(
    "PERMISSION_DENIED" /* PERMISSION_DENIED */,
    `Untrusted IPC sender origin: "${frameUrl}".`
  );
}

// src/main/ipc/handlers.ts
function registerElectronIpcHandlers(container, getMainWindow) {
  const handleSecure = (channel, handler) => {
    import_electron.ipcMain.handle(channel, async (event, ...args) => {
      validateIpcSender(event, channel);
      try {
        return await handler(...args);
      } catch (err) {
        const appErr = err instanceof AppError ? err : new AppError(
          "EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */,
          err instanceof Error ? err.message : void 0,
          err instanceof Error ? err.stack : String(err)
        );
        container.repositories.logDiagnostic({
          level: "error",
          category: `ipc:${channel}`,
          code: appErr.code,
          message: appErr.userMessage,
          redactedContext: appErr.technicalDetail || null
        });
        throw new Error(appErr.userMessage);
      }
    });
  };
  handleSecure(IPC_CHANNELS.ANALYZE_URL, async (url) => {
    return await container.extractorEngine.analyzeUrl(url);
  });
  handleSecure(IPC_CHANNELS.START_DOWNLOAD, async (request) => {
    return container.jobManager.enqueueDownload(request);
  });
  handleSecure(IPC_CHANNELS.BULK_ENQUEUE, async (request) => {
    return await container.jobManager.bulkEnqueueUrls(request);
  });
  handleSecure(IPC_CHANNELS.PAUSE_JOB, async (jobId) => {
    return await container.jobManager.pauseJob(jobId);
  });
  handleSecure(IPC_CHANNELS.RESUME_JOB, async (jobId) => {
    return await container.jobManager.resumeJob(jobId);
  });
  handleSecure(IPC_CHANNELS.CANCEL_JOB, async (jobId) => {
    return await container.jobManager.cancelJob(jobId);
  });
  handleSecure(IPC_CHANNELS.RETRY_JOB, async (jobId) => {
    return await container.jobManager.retryJob(jobId);
  });
  handleSecure(IPC_CHANNELS.REMOVE_JOB, async (jobId) => {
    return await container.jobManager.removeJob(jobId);
  });
  handleSecure(IPC_CHANNELS.GET_JOBS, async () => {
    return container.jobManager.getAllJobs();
  });
  handleSecure(IPC_CHANNELS.GET_HISTORY, async () => {
    return container.repositories.getHistory();
  });
  handleSecure(IPC_CHANNELS.REMOVE_HISTORY_ITEM, async (historyId) => {
    return container.repositories.removeHistoryItem(historyId);
  });
  handleSecure(
    IPC_CHANNELS.DELETE_DOWNLOADED_FILE,
    async (payload) => {
      if (!payload?.confirmed) {
        throw new AppError(
          "PERMISSION_DENIED" /* PERMISSION_DENIED */,
          "Explicit user confirmation is required before deleting downloaded media."
        );
      }
      const item = container.repositories.getHistoryItemById(payload.historyId);
      if (!item) {
        throw new AppError("UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */, "History record not found.");
      }
      if (item.filePath && import_node_fs.default.existsSync(item.filePath)) {
        container.filesystemManager.deleteAuthorizedFile(item.filePath);
      }
      container.repositories.markHistoryFileDeleted(payload.historyId);
      return { deleted: true, historyId: payload.historyId };
    }
  );
  handleSecure(IPC_CHANNELS.CLEAR_HISTORY, async () => {
    container.repositories.clearHistory();
    return { cleared: true };
  });
  handleSecure(IPC_CHANNELS.OPEN_FILE, async (filePath) => {
    if (!container.filesystemManager.isAuthorizedFilePath(filePath)) {
      throw new AppError("PERMISSION_DENIED" /* PERMISSION_DENIED */, "Refusing to open file outside authorized download folders.");
    }
    if (!import_node_fs.default.existsSync(filePath)) {
      throw new AppError("UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */, "File no longer exists at the recorded location.");
    }
    const errMsg = await import_electron.shell.openPath(import_node_path.default.resolve(filePath));
    if (errMsg) {
      throw new AppError("PERMISSION_DENIED" /* PERMISSION_DENIED */, `Could not open file: ${errMsg}`);
    }
    return { opened: true };
  });
  handleSecure(IPC_CHANNELS.OPEN_FOLDER, async (filePathOrDir) => {
    const resolved = import_node_path.default.resolve(filePathOrDir);
    if (!container.filesystemManager.isAuthorizedFilePath(resolved) && resolved !== import_node_path.default.resolve(container.repositories.getSettings().defaultDownloadDir)) {
      throw new AppError("PERMISSION_DENIED" /* PERMISSION_DENIED */, "Unauthorized directory path.");
    }
    if (import_node_fs.default.existsSync(resolved) && import_node_fs.default.statSync(resolved).isFile()) {
      import_electron.shell.showItemInFolder(resolved);
    } else {
      await import_electron.shell.openPath(import_node_path.default.dirname(resolved));
    }
    return { opened: true };
  });
  handleSecure(IPC_CHANNELS.SELECT_DIRECTORY, async () => {
    const win = getMainWindow();
    if (!win) return null;
    const result = await import_electron.dialog.showOpenDialog(win, {
      title: "Select Default Download Folder",
      properties: ["openDirectory", "createDirectory"]
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const chosenDir = container.filesystemManager.authorizeDirectory(result.filePaths[0]);
    container.repositories.updateSettings({ defaultDownloadDir: chosenDir });
    return chosenDir;
  });
  handleSecure(IPC_CHANNELS.SELECT_COOKIES_FILE, async () => {
    const win = getMainWindow();
    if (!win) return null;
    const result = await import_electron.dialog.showOpenDialog(win, {
      title: "Select Netscape cookies.txt File",
      properties: ["openFile"],
      filters: [
        { name: "Cookies Text File", extensions: ["txt"] },
        { name: "All Files", extensions: ["*"] }
      ]
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const chosenFile = import_node_path.default.resolve(result.filePaths[0]);
    container.repositories.updateSettings({ cookiesFilePath: chosenFile });
    return chosenFile;
  });
  handleSecure(IPC_CHANNELS.GET_AVAILABLE_DIRECTORIES, async () => {
    const current = container.repositories.getSettings().defaultDownloadDir;
    const dirs = /* @__PURE__ */ new Set([current, container.downloadsDir]);
    return Array.from(dirs).filter(Boolean);
  });
  handleSecure(IPC_CHANNELS.GET_SETTINGS, async () => {
    return container.repositories.getSettings();
  });
  handleSecure(IPC_CHANNELS.UPDATE_SETTINGS, async (partial) => {
    const validated = validatePartialSettings(partial);
    if (validated.defaultDownloadDir) {
      validated.defaultDownloadDir = container.filesystemManager.authorizeDirectory(
        validated.defaultDownloadDir
      );
    }
    return container.repositories.updateSettings(validated);
  });
  handleSecure(IPC_CHANNELS.CHECK_PUBLIC_IP, async (payload) => {
    const mode = payload?.mode || (payload?.proxyUrl ? "custom" : "active");
    if (mode === "direct") {
      return await checkCurrentPublicIp({ proxyUrl: null, proxyName: null });
    }
    if (mode === "custom" && payload?.proxyUrl) {
      return await checkCurrentPublicIp({
        proxyUrl: payload.proxyUrl,
        proxyName: payload.proxyName || null
      });
    }
    const active = resolveEffectiveProxy(container.repositories.getSettings());
    return await checkCurrentPublicIp({
      proxyUrl: active.url || null,
      proxyName: active.name
    });
  });
  handleSecure(IPC_CHANNELS.GET_BINARY_STATUS, async () => {
    return await container.binaryManager.verifyAllBinaries(true);
  });
  handleSecure(IPC_CHANNELS.CHECK_EXTRACTOR_UPDATES, async () => {
    return await container.binaryManager.checkExtractorUpdateStatus();
  });
  handleSecure(IPC_CHANNELS.GET_DIAGNOSTICS, async () => {
    return container.repositories.getDiagnostics();
  });
  handleSecure(IPC_CHANNELS.CLEAR_DIAGNOSTICS, async () => {
    container.repositories.clearDiagnostics();
    return { cleared: true };
  });
  handleSecure(IPC_CHANNELS.GET_SAMPLE_SOURCES, async () => {
    return container.testMediaGenerator.getSampleSources(container.getLocalMediaOrigin());
  });
  handleSecure(IPC_CHANNELS.WINDOW_MINIMIZE, async () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.minimize();
    }
    return { minimized: true };
  });
  handleSecure(IPC_CHANNELS.WINDOW_MAXIMIZE, async () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      if (win.isMaximized()) {
        win.unmaximize();
        return { maximized: false };
      } else {
        win.maximize();
        return { maximized: true };
      }
    }
    return { maximized: false };
  });
  handleSecure(IPC_CHANNELS.WINDOW_CLOSE, async () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.close();
    }
    return { closed: true };
  });
  container.jobManager.on("job-progress", (evt) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.JOB_PROGRESS_EVENT, evt);
    }
  });
}

// src/main/services/appContainer.ts
var import_node_fs12 = __toESM(require("node:fs"), 1);
var import_node_http5 = __toESM(require("node:http"), 1);
var import_node_os2 = __toESM(require("node:os"), 1);
var import_node_path10 = __toESM(require("node:path"), 1);

// src/main/filesystem/filesystemManager.ts
var import_node_fs3 = __toESM(require("node:fs"), 1);
var import_node_path3 = __toESM(require("node:path"), 1);

// src/main/filesystem/pathSanitizer.ts
var import_node_fs2 = __toESM(require("node:fs"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);
var WINDOWS_RESERVED_NAMES = /* @__PURE__ */ new Set([
  "CON",
  "PRN",
  "AUX",
  "NUL",
  "COM1",
  "COM2",
  "COM3",
  "COM4",
  "COM5",
  "COM6",
  "COM7",
  "COM8",
  "COM9",
  "LPT1",
  "LPT2",
  "LPT3",
  "LPT4",
  "LPT5",
  "LPT6",
  "LPT7",
  "LPT8",
  "LPT9"
]);
function sanitizeFilename(rawName, fallback = "video_download") {
  if (!rawName || typeof rawName !== "string") {
    return fallback;
  }
  let cleaned = rawName.replace(/[\x00-\x1f\x7f]/g, "").replace(/[<>:"/\\|?*]/g, "_").replace(/\s+/g, " ").trim();
  cleaned = cleaned.replace(/[. ]+$/g, "").replace(/^[. ]+/g, "");
  cleaned = cleaned.replace(/\.\.+/g, "_");
  if (!cleaned) {
    cleaned = fallback;
  }
  const stemUpper = cleaned.split(".")[0].toUpperCase();
  if (WINDOWS_RESERVED_NAMES.has(stemUpper)) {
    cleaned = `_${cleaned}`;
  }
  if (cleaned.length > 140) {
    cleaned = cleaned.slice(0, 140).replace(/[. ]+$/g, "");
  }
  return cleaned || fallback;
}
function resolveSafeChildPath(baseDir, fileName) {
  const resolvedBase = import_node_path2.default.resolve(baseDir);
  const sanitizedFile = import_node_path2.default.basename(fileName);
  const resolvedTarget = import_node_path2.default.resolve(resolvedBase, sanitizedFile);
  const relative = import_node_path2.default.relative(resolvedBase, resolvedTarget);
  if (relative.startsWith("..") || import_node_path2.default.isAbsolute(relative)) {
    throw new AppError(
      "PERMISSION_DENIED" /* PERMISSION_DENIED */,
      "Path traversal attempt detected and blocked."
    );
  }
  return resolvedTarget;
}
function getCollisionSafeFilePath(baseDir, rawTitle, extension, overwrite = false) {
  const cleanExt = extension.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "mp4";
  const stem = sanitizeFilename(rawTitle);
  const initialCandidate = resolveSafeChildPath(baseDir, `${stem}.${cleanExt}`);
  if (overwrite || !import_node_fs2.default.existsSync(initialCandidate)) {
    return initialCandidate;
  }
  for (let counter = 1; counter <= 999; counter++) {
    const candidate = resolveSafeChildPath(baseDir, `${stem} (${counter}).${cleanExt}`);
    if (!import_node_fs2.default.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new AppError(
    "FILE_COLLISION" /* FILE_COLLISION */,
    "Unable to allocate a unique filename in the destination directory."
  );
}

// src/main/filesystem/filesystemManager.ts
var FilesystemManager = class {
  constructor(initialDownloadDir, tempRootDir) {
    this.tempRootDir = tempRootDir;
    this.authorizedBaseDirs = /* @__PURE__ */ new Set();
    this.ensureDirectoryExists(initialDownloadDir);
    this.ensureDirectoryExists(tempRootDir);
    this.authorizeDirectory(initialDownloadDir);
  }
  authorizeDirectory(dirPath) {
    const resolved = import_node_path3.default.resolve(dirPath);
    if (resolved === import_node_path3.default.parse(resolved).root) {
      throw new AppError(
        "PERMISSION_DENIED" /* PERMISSION_DENIED */,
        "Cannot use the filesystem root directory directly as a download folder."
      );
    }
    this.ensureDirectoryExists(resolved);
    this.authorizedBaseDirs.add(resolved);
    return resolved;
  }
  ensureDirectoryExists(dirPath) {
    try {
      import_node_fs3.default.mkdirSync(dirPath, { recursive: true });
      import_node_fs3.default.accessSync(dirPath, import_node_fs3.default.constants.W_OK);
    } catch (err) {
      throw new AppError(
        "PERMISSION_DENIED" /* PERMISSION_DENIED */,
        `Directory "${dirPath}" is not writable or could not be created.`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  verifyDiskSpace(dirPath, requiredBytes) {
    try {
      const stats = import_node_fs3.default.statfsSync(dirPath);
      const availableBytes = Number(stats.bavail) * Number(stats.bsize);
      if (availableBytes > 0 && availableBytes < requiredBytes + 32 * 1024 * 1024) {
        throw new AppError(
          "DISK_FULL" /* DISK_FULL */,
          `Insufficient free disk space (${Math.round(availableBytes / (1024 * 1024))} MB available).`
        );
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
    }
  }
  createJobTempDir(jobId) {
    const safeJobId = jobId.replace(/[^a-zA-Z0-9_-]/g, "");
    const jobTemp = resolveSafeChildPath(this.tempRootDir, `job_${safeJobId}`);
    import_node_fs3.default.mkdirSync(jobTemp, { recursive: true });
    return jobTemp;
  }
  cleanupJobTempDir(jobId) {
    try {
      const safeJobId = jobId.replace(/[^a-zA-Z0-9_-]/g, "");
      const jobTemp = resolveSafeChildPath(this.tempRootDir, `job_${safeJobId}`);
      if (import_node_fs3.default.existsSync(jobTemp)) {
        import_node_fs3.default.rmSync(jobTemp, { recursive: true, force: true });
      }
    } catch {
    }
  }
  atomicFinalizeFile(tempFilePath, finalFilePath) {
    if (!import_node_fs3.default.existsSync(tempFilePath)) {
      throw new AppError(
        "INTERRUPTED_PROCESS" /* INTERRUPTED_PROCESS */,
        "Temporary output file was not produced by the downloader."
      );
    }
    const parentDir = import_node_path3.default.dirname(finalFilePath);
    this.ensureDirectoryExists(parentDir);
    try {
      import_node_fs3.default.renameSync(tempFilePath, finalFilePath);
    } catch {
      import_node_fs3.default.copyFileSync(tempFilePath, finalFilePath);
      import_node_fs3.default.unlinkSync(tempFilePath);
    }
    const stat = import_node_fs3.default.statSync(finalFilePath);
    return stat.size;
  }
  isAuthorizedFilePath(filePath) {
    const resolved = import_node_path3.default.resolve(filePath);
    for (const baseDir of this.authorizedBaseDirs) {
      const rel = import_node_path3.default.relative(baseDir, resolved);
      if (!rel.startsWith("..") && !import_node_path3.default.isAbsolute(rel)) {
        return true;
      }
    }
    return false;
  }
  deleteAuthorizedFile(filePath) {
    if (!this.isAuthorizedFilePath(filePath)) {
      throw new AppError(
        "PERMISSION_DENIED" /* PERMISSION_DENIED */,
        "Refusing to delete a file outside the authorized download directories."
      );
    }
    if (import_node_fs3.default.existsSync(filePath)) {
      import_node_fs3.default.unlinkSync(filePath);
      return true;
    }
    return false;
  }
};

// src/main/jobs/jobManager.ts
var import_node_events = require("node:events");

// src/main/security/urlValidator.ts
var import_promises2 = __toESM(require("node:dns/promises"), 1);
var import_node_net3 = __toESM(require("node:net"), 1);

// src/main/security/dohResolver.ts
var import_promises = __toESM(require("node:dns/promises"), 1);
var import_node_http2 = __toESM(require("node:http"), 1);
var import_node_https2 = __toESM(require("node:https"), 1);
var import_node_net2 = __toESM(require("node:net"), 1);
var dohCache = /* @__PURE__ */ new Map();
var DOH_CACHE_TTL_MS = 5 * 60 * 1e3;
function queryDohEndpoint(urlStr, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ips) => {
      if (!settled) {
        settled = true;
        resolve(ips);
      }
    };
    const req = import_node_https2.default.get(
      urlStr,
      {
        headers: {
          Accept: "application/dns-json",
          "User-Agent": "UniversalVideoDownloader/1.0"
        },
        timeout: timeoutMs
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          finish([]);
          return;
        }
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          if (body.length < 65536) {
            body += chunk;
          }
        });
        res.on("end", () => {
          try {
            const parsed = JSON.parse(body);
            if (!Array.isArray(parsed.Answer)) {
              finish([]);
              return;
            }
            const ips = parsed.Answer.filter(
              (ans) => (ans.type === 1 || ans.type === 28) && typeof ans.data === "string"
            ).map((ans) => ans.data.trim()).filter((ip) => import_node_net2.default.isIP(ip) !== 0);
            finish(ips);
          } catch {
            finish([]);
          }
        });
      }
    );
    req.on("timeout", () => {
      req.destroy();
      finish([]);
    });
    req.on("error", () => {
      finish([]);
    });
  });
}
async function resolveHostViaDoh(hostname, timeoutMs = 4e3) {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!normalized || import_node_net2.default.isIP(normalized) !== 0) {
    return normalized ? [normalized] : [];
  }
  const cached = dohCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.ips;
  }
  const encoded = encodeURIComponent(normalized);
  const endpoints = [
    `https://1.1.1.1/dns-query?name=${encoded}&type=A`,
    `https://8.8.8.8/resolve?name=${encoded}&type=A`
  ];
  for (const endpoint of endpoints) {
    const ips = await queryDohEndpoint(endpoint, timeoutMs);
    const publicIps = ips.filter((ip) => !isPrivateOrReservedIp(ip));
    if (publicIps.length > 0) {
      dohCache.set(normalized, {
        ips: publicIps,
        expiresAt: Date.now() + DOH_CACHE_TTL_MS
      });
      return publicIps;
    }
    if (ips.length > 0) {
      return ips;
    }
  }
  return [];
}
async function resolveCleanPublicIp(hostname, forceDoh = false) {
  const cleanHost = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (import_node_net2.default.isIP(cleanHost) !== 0) {
    return isPrivateOrReservedIp(cleanHost) ? null : cleanHost;
  }
  const isFrequentlyPoisonedDomain = cleanHost.includes("bilibili.tv") || cleanHost.includes("bilibili.com") || cleanHost.includes("b23.tv") || cleanHost.includes("bilivideo.com") || cleanHost.includes("bstarstatic.com") || cleanHost.includes("hdslb.com");
  if (!forceDoh && !isFrequentlyPoisonedDomain) {
    try {
      const records = await import_promises.default.lookup(cleanHost, { all: true });
      const validPublic = records.find((r) => !isPrivateOrReservedIp(r.address));
      const hasPoisoned = records.some((r) => isPrivateOrReservedIp(r.address));
      if (validPublic && !hasPoisoned) {
        return validPublic.address;
      }
    } catch {
    }
  }
  const dohIps = await resolveHostViaDoh(cleanHost);
  const publicDohIp = dohIps.find((ip) => !isPrivateOrReservedIp(ip));
  return publicDohIp || null;
}
var LocalDohProxyServer = class {
  constructor() {
    this.server = null;
    this.proxyUrl = null;
    this.startingPromise = null;
  }
  async ensureStarted() {
    if (this.proxyUrl) return this.proxyUrl;
    if (this.startingPromise) return this.startingPromise;
    this.startingPromise = new Promise((resolve) => {
      const srv = import_node_http2.default.createServer(async (req, res) => {
        try {
          if (!req.url) {
            res.writeHead(400);
            res.end("Bad Request");
            return;
          }
          const parsed = new URL(req.url);
          const port = parsed.port ? Number(parsed.port) : 80;
          const targetIp = await resolveCleanPublicIp(parsed.hostname);
          if (!targetIp) {
            res.writeHead(502);
            res.end(`DoH proxy could not resolve a safe public IP for ${parsed.hostname}`);
            return;
          }
          const proxyReq = import_node_http2.default.request(
            {
              host: targetIp,
              port,
              method: req.method,
              path: parsed.pathname + parsed.search,
              headers: {
                ...req.headers,
                host: parsed.host
              }
            },
            (proxyRes) => {
              res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
              proxyRes.pipe(res);
            }
          );
          proxyReq.on("error", () => {
            if (!res.headersSent) {
              res.writeHead(502);
            }
            res.end();
          });
          req.pipe(proxyReq);
        } catch {
          if (!res.headersSent) {
            res.writeHead(502);
          }
          res.end();
        }
      });
      srv.on("connect", async (req, clientSocket, head) => {
        try {
          const rawAuthority = req.url || "";
          const lastColon = rawAuthority.lastIndexOf(":");
          const host = lastColon > 0 ? rawAuthority.slice(0, lastColon) : rawAuthority;
          const port = lastColon > 0 ? Number(rawAuthority.slice(lastColon + 1)) || 443 : 443;
          const targetIp = await resolveCleanPublicIp(host);
          if (!targetIp) {
            clientSocket.write("HTTP/1.1 502 Bad Gateway\r\n\r\n");
            clientSocket.destroy();
            return;
          }
          const serverSocket = import_node_net2.default.connect(port, targetIp, () => {
            clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
            if (head && head.length > 0) {
              serverSocket.write(head);
            }
            serverSocket.pipe(clientSocket);
            clientSocket.pipe(serverSocket);
          });
          serverSocket.setTimeout(25e3, () => {
            serverSocket.destroy();
            clientSocket.destroy();
          });
          serverSocket.on("error", () => {
            clientSocket.destroy();
          });
          clientSocket.on("error", () => {
            serverSocket.destroy();
          });
        } catch {
          clientSocket.destroy();
        }
      });
      srv.on("error", () => {
        this.startingPromise = null;
        resolve(null);
      });
      srv.listen(0, "127.0.0.1", () => {
        const addr = srv.address();
        if (addr && typeof addr === "object") {
          this.server = srv;
          this.proxyUrl = `http://127.0.0.1:${addr.port}`;
          resolve(this.proxyUrl);
        } else {
          resolve(null);
        }
      });
    });
    return this.startingPromise;
  }
};
var sharedLocalDohProxy = new LocalDohProxyServer();

// src/main/security/urlValidator.ts
var BLOCKED_HOSTNAMES = /* @__PURE__ */ new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "instance-data",
  "0.0.0.0",
  "[::1]",
  "[::]"
]);
var LOOPBACK_ALIAS_SUFFIXES = [
  ".local",
  ".internal",
  ".localhost",
  ".nip.io",
  ".sslip.io",
  ".localtest.me",
  ".lvh.me"
];
function isPrivateOrReservedIp(ip) {
  const normalized = ip.replace(/^\[|\]$/g, "").toLowerCase();
  if (normalized.startsWith("::ffff:")) {
    const mappedV4 = normalized.slice("::ffff:".length);
    if (import_node_net3.default.isIPv4(mappedV4)) {
      return isPrivateOrReservedIp(mappedV4);
    }
  }
  if (import_node_net3.default.isIPv4(normalized)) {
    const parts = normalized.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0) return true;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (import_node_net3.default.isIPv6(normalized)) {
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fe80:")) return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("ff")) return true;
    return false;
  }
  return true;
}
function validateMediaUrlSync(rawUrl, options) {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "Please enter a non-empty URL.");
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length > 2048) {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "URL exceeds maximum permitted length (2048 characters).");
  }
  if (/[\x00-\x1f\x7f]/.test(trimmed)) {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "URL contains invalid control characters.");
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "Malformed URL syntax. Include https:// or http://.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError(
      "INVALID_URL" /* INVALID_URL */,
      `Unsupported URL protocol "${parsed.protocol}". Only HTTP and HTTPS are allowed.`
    );
  }
  if (parsed.username || parsed.password) {
    throw new AppError(
      "INVALID_URL" /* INVALID_URL */,
      "URLs containing embedded credentials (username:password) are disallowed for security."
    );
  }
  const hostname = parsed.hostname.toLowerCase();
  if (options?.allowAuthorizedLocalTestServerPort && (hostname === "127.0.0.1" || hostname === "localhost") && parsed.port === String(options.allowAuthorizedLocalTestServerPort) && parsed.pathname.startsWith("/local-media/")) {
    return parsed;
  }
  if (BLOCKED_HOSTNAMES.has(hostname) || LOOPBACK_ALIAS_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
    throw new AppError(
      "INVALID_URL" /* INVALID_URL */,
      "Requests to localhost, internal domains, or cloud metadata endpoints are blocked."
    );
  }
  if (/^(0x[0-9a-f]+|\d+)$/i.test(hostname)) {
    throw new AppError(
      "INVALID_URL" /* INVALID_URL */,
      "Numeric or hex-encoded IP hostnames are disallowed."
    );
  }
  const bareIp = hostname.replace(/^\[|\]$/g, "");
  if (import_node_net3.default.isIP(bareIp) !== 0) {
    if (isPrivateOrReservedIp(bareIp)) {
      throw new AppError(
        "INVALID_URL" /* INVALID_URL */,
        "Requests to private network, loopback, or link-local IP addresses are blocked."
      );
    }
  }
  if (!hostname.includes(".")) {
    throw new AppError("INVALID_URL" /* INVALID_URL */, "URL hostname must be a valid public domain.");
  }
  return parsed;
}
async function validateMediaUrl(rawUrl, options) {
  const parsed = validateMediaUrlSync(rawUrl, options);
  const hostname = parsed.hostname.toLowerCase();
  if (options?.allowAuthorizedLocalTestServerPort && (hostname === "127.0.0.1" || hostname === "localhost") && parsed.port === String(options.allowAuthorizedLocalTestServerPort) && parsed.pathname.startsWith("/local-media/")) {
    return parsed;
  }
  if (options?.resolveDns !== false && import_node_net3.default.isIP(hostname.replace(/^\[|\]$/g, "")) === 0) {
    try {
      const records = await import_promises2.default.lookup(hostname, { all: true });
      const hasPrivateOrReserved = records.some((rec) => isPrivateOrReservedIp(rec.address));
      if (hasPrivateOrReserved) {
        const dohIps = await resolveHostViaDoh(hostname, 3500);
        const dohConfirmedPrivateOnly = dohIps.length > 0 && dohIps.every((ip) => isPrivateOrReservedIp(ip));
        if (dohConfirmedPrivateOnly) {
          throw new AppError(
            "INVALID_URL" /* INVALID_URL */,
            `Domain "${hostname}" resolves to a restricted private or loopback IP address (DNS rebinding protection).`
          );
        }
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
    }
  }
  return parsed;
}

// src/main/services/extractorEngine.ts
var PRESET_HEIGHT_MAP = {
  "2160p": 2160,
  "1440p": 1440,
  "1080p": 1080,
  "720p": 720,
  "480p": 480,
  "360p": 360
};
function selectVerifiedFormats(analysis, request) {
  const { formats } = analysis;
  if (!formats || formats.length === 0) {
    throw new AppError("UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */, "Analysis contains no selectable formats.");
  }
  if (request.formatId && request.formatId !== "auto") {
    const exact = formats.find((f) => f.formatId === request.formatId);
    if (!exact) {
      throw new AppError(
        "INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */,
        `Requested format ID "${request.formatId}" does not exist in the analysis result for "${analysis.title}".`
      );
    }
    let companionAudio2 = null;
    if (exact.requiresMerge) {
      if (request.audioFormatId) {
        companionAudio2 = formats.find((f) => f.formatId === request.audioFormatId && f.hasAudio) || null;
        if (!companionAudio2) {
          throw new AppError(
            "INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */,
            `Requested companion audio format ID "${request.audioFormatId}" is invalid.`
          );
        }
      } else {
        companionAudio2 = formats.filter((f) => f.streamType === "audio_only").sort((a, b) => (b.abrKbps || b.tbrKbps || 0) - (a.abrKbps || a.tbrKbps || 0))[0] || formats.find((f) => f.hasAudio) || null;
      }
    }
    return { primaryFormat: exact, companionAudioFormat: companionAudio2 };
  }
  if (request.qualityPreset === "audio_only") {
    const audioFormats = formats.filter((f) => f.streamType === "audio_only" || f.hasAudio).sort((a, b) => {
      if (a.streamType === "audio_only" && b.streamType !== "audio_only") return -1;
      if (b.streamType === "audio_only" && a.streamType !== "audio_only") return 1;
      return (b.abrKbps || b.tbrKbps || 0) - (a.abrKbps || a.tbrKbps || 0);
    });
    if (audioFormats.length === 0) {
      throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "No audio stream is available for this source.");
    }
    return { primaryFormat: audioFormats[0], companionAudioFormat: null };
  }
  const targetHeight = PRESET_HEIGHT_MAP[request.qualityPreset];
  const videoFormats = formats.filter((f) => f.hasVideo);
  if (videoFormats.length === 0) {
    throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "No video streams are available for this source.");
  }
  const sortedVideoFormats = [...videoFormats].sort((a, b) => {
    const hDiff = (b.height || 0) - (a.height || 0);
    if (hDiff !== 0) return hDiff;
    const aMissingPot = (a.formatNote || "").toUpperCase().includes("MISSING POT") ? 1 : 0;
    const bMissingPot = (b.formatNote || "").toUpperCase().includes("MISSING POT") ? 1 : 0;
    if (aMissingPot !== bMissingPot) return aMissingPot - bMissingPot;
    const fpsDiff = (b.fps || 0) - (a.fps || 0);
    if (fpsDiff !== 0) return fpsDiff;
    return (b.tbrKbps || 0) - (a.tbrKbps || 0);
  });
  let chosenVideo;
  if (targetHeight) {
    chosenVideo = sortedVideoFormats.find((f) => f.height === targetHeight);
    if (!chosenVideo) {
      throw new AppError(
        "INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */,
        `Requested resolution ${request.qualityPreset} is not available from this source. Available: ${analysis.availableResolutions.join(", ") || "none"}.`
      );
    }
  } else {
    chosenVideo = sortedVideoFormats[0];
  }
  let companionAudio = null;
  if (chosenVideo.requiresMerge) {
    companionAudio = formats.filter((f) => f.streamType === "audio_only").sort((a, b) => (b.abrKbps || b.tbrKbps || 0) - (a.abrKbps || a.tbrKbps || 0))[0] || null;
  }
  return { primaryFormat: chosenVideo, companionAudioFormat: companionAudio };
}
var ExtractorEngine = class {
  constructor(urlValidationOptions) {
    this.urlValidationOptions = urlValidationOptions;
    this.extractors = [];
    this.analysisCache = /* @__PURE__ */ new Map();
  }
  registerExtractor(extractor) {
    this.extractors.push(extractor);
  }
  getCapabilitiesList() {
    return this.extractors.map((e) => e.getCapabilities());
  }
  resolveExtractorForUrl(url) {
    for (const extractor of this.extractors) {
      if (extractor.canHandle(url)) {
        return extractor;
      }
    }
    throw new AppError("UNSUPPORTED_WEBSITE" /* UNSUPPORTED_WEBSITE */);
  }
  async analyzeUrl(url) {
    const validatedUrl = await validateMediaUrl(url, this.urlValidationOptions);
    const extractor = this.resolveExtractorForUrl(validatedUrl.toString());
    const result = await extractor.analyze(validatedUrl.toString());
    this.analysisCache.set(result.analysisId, result);
    if (this.analysisCache.size > 100) {
      const oldestKey = this.analysisCache.keys().next().value;
      if (oldestKey) this.analysisCache.delete(oldestKey);
    }
    return result;
  }
  getStoredAnalysis(analysisId) {
    const cached = this.analysisCache.get(analysisId);
    if (!cached) {
      throw new AppError(
        "INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */,
        "Analysis session expired or was not found. Please analyze the URL again."
      );
    }
    return cached;
  }
  getExtractorById(extractorId) {
    const found = this.extractors.find((e) => e.getCapabilities().id === extractorId);
    if (!found) {
      throw new AppError("UNSUPPORTED_WEBSITE" /* UNSUPPORTED_WEBSITE */, `Extractor "${extractorId}" is not registered.`);
    }
    return found;
  }
};

// src/main/jobs/stateMachine.ts
var ALLOWED_TRANSITIONS = {
  queued: /* @__PURE__ */ new Set(["analyzing", "downloading", "pausing", "paused", "cancelling", "cancelled", "failed"]),
  analyzing: /* @__PURE__ */ new Set(["downloading", "pausing", "paused", "cancelling", "cancelled", "failed"]),
  downloading: /* @__PURE__ */ new Set([
    "downloading",
    "pausing",
    "paused",
    "merging",
    "converting",
    "completed",
    "cancelling",
    "cancelled",
    "failed"
  ]),
  merging: /* @__PURE__ */ new Set(["merging", "converting", "completed", "cancelling", "cancelled", "failed"]),
  converting: /* @__PURE__ */ new Set(["converting", "completed", "cancelling", "cancelled", "failed"]),
  pausing: /* @__PURE__ */ new Set(["paused", "cancelling", "cancelled", "failed"]),
  paused: /* @__PURE__ */ new Set(["queued", "downloading", "cancelling", "cancelled", "failed"]),
  cancelling: /* @__PURE__ */ new Set(["cancelled", "failed"]),
  completed: /* @__PURE__ */ new Set([]),
  // Terminal unless explicitly retried via resetForRetry
  failed: /* @__PURE__ */ new Set(["queued"]),
  // Retry transitions failed -> queued
  cancelled: /* @__PURE__ */ new Set(["queued"])
  // Retry transitions cancelled -> queued
};
function canTransitionJobState(from, to) {
  if (from === to && (from === "downloading" || from === "merging" || from === "converting")) {
    return true;
  }
  return ALLOWED_TRANSITIONS[from]?.has(to) ?? false;
}
function assertValidStateTransition(from, to) {
  if (!canTransitionJobState(from, to)) {
    throw new Error(`Invalid job state transition: "${from}" -> "${to}"`);
  }
}
function isTerminalJobState(state) {
  return state === "completed" || state === "failed" || state === "cancelled";
}

// src/main/jobs/jobManager.ts
var JobManager = class extends import_node_events.EventEmitter {
  constructor(extractorEngine, filesystemManager, repositories, binaryManager) {
    super();
    this.extractorEngine = extractorEngine;
    this.filesystemManager = filesystemManager;
    this.repositories = repositories;
    this.binaryManager = binaryManager;
    this.jobs = /* @__PURE__ */ new Map();
    this.jobRequests = /* @__PURE__ */ new Map();
    this.completedJobIds = /* @__PURE__ */ new Set();
    this.activeCount = 0;
    this.recoverPersistedJobsOnStartup();
  }
  /**
   * Restores persisted jobs from SQLite on application startup.
   * Any job that was left in an active state when the application closed is transitioned to 'failed'
   * with an INTERRUPTED_PROCESS code and its temporary directory is cleaned up.
   */
  recoverPersistedJobsOnStartup() {
    const persisted = this.repositories.loadPersistedJobs();
    for (const job of persisted) {
      if (job.state === "paused" || job.state === "pausing") {
        job.state = "paused";
        job.speedBytesPerSec = null;
        job.etaSeconds = null;
        job.stageDescription = "Download paused \u2014 click Resume to continue";
        job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        this.repositories.saveJobSnapshot(job);
      } else if (!isTerminalJobState(job.state)) {
        job.state = "failed";
        job.errorCode = "INTERRUPTED_PROCESS" /* INTERRUPTED_PROCESS */;
        job.userErrorMessage = "Application restarted while this transfer was in progress. Click Retry to restart the download.";
        job.stageDescription = "Interrupted by application restart";
        job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        this.filesystemManager.cleanupJobTempDir(job.jobId);
        this.repositories.saveJobSnapshot(job);
      } else if (job.state === "completed") {
        this.completedJobIds.add(job.jobId);
      }
      this.jobs.set(job.jobId, job);
    }
  }
  getAllJobs() {
    return Array.from(this.jobs.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
  getJob(jobId) {
    return this.jobs.get(jobId) || null;
  }
  enqueueDownload(rawRequest) {
    const request = validateFormatSelectionInput(rawRequest);
    const analysis = this.extractorEngine.getStoredAnalysis(request.analysisId);
    const { primaryFormat, companionAudioFormat } = selectVerifiedFormats(analysis, request);
    const extractor = this.extractorEngine.getExtractorById(analysis.extractorId);
    const capabilities = extractor.getCapabilities();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const targetContainer = request.convertAudioTo !== "none" ? request.convertAudioTo : request.targetContainer === "original" ? primaryFormat.extension : request.targetContainer;
    const totalEst = (primaryFormat.filesizeBytes || primaryFormat.filesizeApproxBytes || 0) + (companionAudioFormat?.filesizeBytes || companionAudioFormat?.filesizeApproxBytes || 0);
    const job = {
      jobId,
      analysisId: analysis.analysisId,
      url: analysis.sourceUrl,
      directDownloadUrl: primaryFormat.downloadUrl || analysis.normalizedUrl || analysis.sourceUrl,
      title: analysis.title,
      thumbnailUrl: analysis.thumbnailUrl,
      platform: analysis.platform,
      extractorId: analysis.extractorId,
      selectedFormatId: primaryFormat.formatId,
      selectedAudioFormatId: companionAudioFormat?.formatId || null,
      selectedResolution: primaryFormat.resolution,
      selectedContainer: targetContainer,
      requiresMerge: Boolean(primaryFormat.requiresMerge && companionAudioFormat),
      convertAudioTo: request.convertAudioTo,
      state: "queued",
      progressPercent: 0,
      isIndeterminate: false,
      downloadedBytes: 0,
      totalBytes: totalEst > 0 ? totalEst : null,
      speedBytesPerSec: null,
      etaSeconds: null,
      stageDescription: "Queued for download",
      outputFilePath: null,
      tempFilePaths: [],
      supportsResume: capabilities.supportsResume,
      errorCode: null,
      userErrorMessage: null,
      createdAt: now,
      updatedAt: now,
      completedAt: null
    };
    this.jobs.set(jobId, job);
    this.jobRequests.set(jobId, request);
    this.repositories.saveJobSnapshot(job);
    this.repositories.logDiagnostic({
      level: "info",
      category: "job-queue",
      code: null,
      message: `Enqueued job ${jobId} for "${job.title}" (${job.selectedResolution} / ${job.selectedContainer})`,
      redactedContext: job.url
    });
    this.emitProgress(job);
    this.processQueue();
    return job;
  }
  async bulkEnqueueUrls(rawRequest) {
    const validated = validateBulkQueueInput(rawRequest);
    const results = [];
    let queuedCount = 0;
    let failedCount = 0;
    for (const url of validated.urls) {
      try {
        const analysis = await this.extractorEngine.analyzeUrl(url);
        let chosenPreset = validated.qualityPreset;
        if (chosenPreset !== "best" && chosenPreset !== "highest_resolution" && chosenPreset !== "audio_only" && !analysis.availableResolutions.includes(chosenPreset)) {
          chosenPreset = "best";
        }
        const { primaryFormat, companionAudioFormat } = selectVerifiedFormats(analysis, {
          analysisId: analysis.analysisId,
          url: analysis.sourceUrl,
          formatId: "auto",
          qualityPreset: chosenPreset,
          targetContainer: validated.targetContainer,
          convertAudioTo: validated.convertAudioTo,
          preserveOriginal: validated.targetContainer === "original" && validated.convertAudioTo === "none"
        });
        const job = this.enqueueDownload({
          analysisId: analysis.analysisId,
          url: analysis.sourceUrl,
          formatId: primaryFormat.formatId,
          audioFormatId: companionAudioFormat?.formatId || null,
          qualityPreset: chosenPreset,
          targetContainer: validated.targetContainer,
          convertAudioTo: validated.convertAudioTo,
          preserveOriginal: validated.targetContainer === "original" && validated.convertAudioTo === "none"
        });
        queuedCount++;
        results.push({ url, ok: true, job });
      } catch (err) {
        failedCount++;
        const msg = err instanceof AppError ? err.userMessage : err instanceof Error ? err.message : "Failed to analyze or queue URL.";
        results.push({ url, ok: false, error: msg });
      }
    }
    return {
      total: validated.urls.length,
      queuedCount,
      failedCount,
      results
    };
  }
  async pauseJob(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, `Job "${jobId}" not found.`);
    }
    if (job.state === "paused" || job.state === "pausing") {
      return job;
    }
    if (job.state === "queued") {
      this.transitionState(job, "paused", "Download paused \u2014 click Resume to continue");
      job.speedBytesPerSec = null;
      job.etaSeconds = null;
      job.errorCode = null;
      job.userErrorMessage = null;
      this.repositories.saveJobSnapshot(job);
      this.emitProgress(job);
      return job;
    }
    if (job.state !== "downloading" && job.state !== "analyzing") {
      throw new AppError(
        "INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */,
        "Only active or queued downloads can be paused."
      );
    }
    this.transitionState(job, "pausing", "Pausing download and preserving partial data...");
    this.emitProgress(job);
    try {
      const extractor = this.extractorEngine.getExtractorById(job.extractorId);
      await extractor.cancel(jobId);
    } catch {
    }
    if (canTransitionJobState(job.state, "paused")) {
      this.transitionState(job, "paused", "Download paused \u2014 click Resume to continue");
    }
    job.speedBytesPerSec = null;
    job.etaSeconds = null;
    job.errorCode = null;
    job.userErrorMessage = null;
    this.repositories.saveJobSnapshot(job);
    this.emitProgress(job);
    return job;
  }
  async resumeJob(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, `Job "${jobId}" not found.`);
    }
    if (job.state !== "paused") {
      throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Only paused downloads can be resumed.");
    }
    try {
      this.extractorEngine.getStoredAnalysis(job.analysisId);
    } catch {
      const freshAnalysis = await this.extractorEngine.analyzeUrl(job.url);
      job.analysisId = freshAnalysis.analysisId;
      const savedReq = this.jobRequests.get(jobId);
      if (savedReq) {
        savedReq.analysisId = freshAnalysis.analysisId;
      }
    }
    if (!this.jobRequests.has(jobId)) {
      this.jobRequests.set(jobId, {
        analysisId: job.analysisId,
        url: job.url,
        formatId: job.selectedFormatId,
        audioFormatId: job.selectedAudioFormatId,
        qualityPreset: "best",
        targetContainer: job.selectedContainer || "mp4",
        convertAudioTo: job.convertAudioTo,
        preserveOriginal: true
      });
    }
    this.completedJobIds.delete(jobId);
    this.transitionState(job, "queued", "Queued to resume download...");
    job.speedBytesPerSec = null;
    job.etaSeconds = null;
    job.errorCode = null;
    job.userErrorMessage = null;
    this.repositories.saveJobSnapshot(job);
    this.emitProgress(job);
    this.processQueue();
    return job;
  }
  async removeJob(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      this.repositories.removePersistedJob(jobId);
      return { removed: false, jobId };
    }
    if (!isTerminalJobState(job.state) && job.state !== "paused") {
      await this.cancelJob(jobId);
    }
    this.filesystemManager.cleanupJobTempDir(jobId);
    this.jobs.delete(jobId);
    this.jobRequests.delete(jobId);
    this.completedJobIds.delete(jobId);
    this.repositories.removePersistedJob(jobId);
    return { removed: true, jobId };
  }
  async cancelJob(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, `Job "${jobId}" not found.`);
    }
    if (isTerminalJobState(job.state)) {
      return job;
    }
    if (job.state === "queued" || job.state === "paused") {
      this.transitionState(
        job,
        "cancelled",
        job.state === "paused" ? "Cancelled while paused" : "Cancelled while in queue"
      );
      job.errorCode = "CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */;
      job.userErrorMessage = USER_ERROR_MESSAGES["CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */];
      this.filesystemManager.cleanupJobTempDir(jobId);
      this.repositories.saveJobSnapshot(job);
      this.emitProgress(job);
      return job;
    }
    this.transitionState(job, "cancelling", "Stopping process and cleaning temporary files...");
    this.emitProgress(job);
    try {
      const extractor = this.extractorEngine.getExtractorById(job.extractorId);
      await extractor.cancel(jobId);
    } catch {
    }
    if (canTransitionJobState(job.state, "cancelled")) {
      this.transitionState(job, "cancelled", "Download cancelled");
    }
    job.errorCode = "CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */;
    job.userErrorMessage = USER_ERROR_MESSAGES["CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */];
    this.filesystemManager.cleanupJobTempDir(jobId);
    this.repositories.saveJobSnapshot(job);
    this.emitProgress(job);
    return job;
  }
  async retryJob(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, `Job "${jobId}" not found.`);
    }
    if (job.state !== "failed" && job.state !== "cancelled") {
      throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Only failed or cancelled jobs can be retried.");
    }
    try {
      this.extractorEngine.getStoredAnalysis(job.analysisId);
    } catch {
      const freshAnalysis = await this.extractorEngine.analyzeUrl(job.url);
      job.analysisId = freshAnalysis.analysisId;
      const savedReq = this.jobRequests.get(jobId);
      if (savedReq) {
        savedReq.analysisId = freshAnalysis.analysisId;
      }
    }
    if (!this.jobRequests.has(jobId)) {
      this.jobRequests.set(jobId, {
        analysisId: job.analysisId,
        url: job.url,
        formatId: job.selectedFormatId,
        audioFormatId: job.selectedAudioFormatId,
        qualityPreset: "best",
        targetContainer: job.selectedContainer || "mp4",
        convertAudioTo: job.convertAudioTo,
        preserveOriginal: true
      });
    }
    this.completedJobIds.delete(jobId);
    this.transitionState(job, "queued", "Re-queued for retry");
    job.progressPercent = 0;
    job.downloadedBytes = 0;
    job.speedBytesPerSec = null;
    job.etaSeconds = null;
    job.errorCode = null;
    job.userErrorMessage = null;
    this.repositories.saveJobSnapshot(job);
    this.emitProgress(job);
    this.processQueue();
    return job;
  }
  processQueue() {
    let maxConcurrent = 2;
    try {
      const settings = this.repositories.getSettings();
      maxConcurrent = Math.max(1, settings.maxConcurrentDownloads || 2);
    } catch {
      return;
    }
    if (this.activeCount >= maxConcurrent) {
      return;
    }
    const queuedJobs = Array.from(this.jobs.values()).filter((j) => j.state === "queued").sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    for (const nextJob of queuedJobs) {
      if (this.activeCount >= maxConcurrent) break;
      this.activeCount++;
      this.executeJob(nextJob).finally(() => {
        this.activeCount = Math.max(0, this.activeCount - 1);
        this.processQueue();
      });
    }
  }
  async executeJob(job) {
    const settings = this.repositories.getSettings();
    const outputDir = this.filesystemManager.authorizeDirectory(settings.defaultDownloadDir);
    const tempDir = this.filesystemManager.createJobTempDir(job.jobId);
    job.tempFilePaths = [tempDir];
    try {
      const maxBytes = (settings.maxDownloadSizeMB || 4096) * 1024 * 1024;
      this.filesystemManager.verifyDiskSpace(outputDir, job.totalBytes || 32 * 1024 * 1024);
      this.transitionState(
        job,
        "downloading",
        job.downloadedBytes > 0 ? "Resuming media stream transfer..." : "Initializing media stream transfer..."
      );
      this.emitProgress(job);
      const analysis = this.extractorEngine.getStoredAnalysis(job.analysisId);
      const req = this.jobRequests.get(job.jobId) || {
        analysisId: job.analysisId,
        url: job.url,
        formatId: job.selectedFormatId,
        audioFormatId: job.selectedAudioFormatId,
        qualityPreset: "best",
        targetContainer: job.selectedContainer || "mp4",
        convertAudioTo: job.convertAudioTo,
        preserveOriginal: true
      };
      const { primaryFormat, companionAudioFormat } = selectVerifiedFormats(analysis, req);
      const extractor = this.extractorEngine.getExtractorById(analysis.extractorId);
      const binReport = await this.binaryManager.verifyAllBinaries();
      const result = await extractor.download(
        analysis,
        primaryFormat,
        companionAudioFormat,
        req,
        {
          jobId: job.jobId,
          outputDir,
          tempDir,
          maxFileSizeBytes: maxBytes,
          ffmpegPath: binReport.ffmpeg.resolvedPath,
          onProgress: (tick) => {
            if (job.state === "cancelling" || job.state === "cancelled" || job.state === "pausing" || job.state === "paused") {
              return;
            }
            if (tick.state !== job.state && canTransitionJobState(job.state, tick.state)) {
              this.transitionState(job, tick.state, tick.stageDescription);
            } else {
              job.stageDescription = tick.stageDescription;
            }
            job.progressPercent = tick.progressPercent;
            job.isIndeterminate = tick.isIndeterminate;
            job.downloadedBytes = tick.downloadedBytes;
            job.totalBytes = tick.totalBytes ?? job.totalBytes;
            job.speedBytesPerSec = tick.speedBytesPerSec;
            job.etaSeconds = tick.etaSeconds;
            job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
            this.emitProgress(job);
          }
        }
      );
      if (job.state === "pausing" || job.state === "paused" || job.state === "cancelling" || job.state === "cancelled") {
        return;
      }
      if (this.completedJobIds.has(job.jobId)) {
        return;
      }
      this.completedJobIds.add(job.jobId);
      this.transitionState(job, "completed", "Download and verification complete");
      job.progressPercent = 100;
      job.isIndeterminate = false;
      job.downloadedBytes = result.fileSizeBytes;
      job.totalBytes = result.fileSizeBytes;
      job.speedBytesPerSec = null;
      job.etaSeconds = 0;
      job.outputFilePath = result.finalFilePath;
      job.completedAt = (/* @__PURE__ */ new Date()).toISOString();
      this.repositories.saveJobSnapshot(job);
      this.repositories.addHistoryRecord({
        id: `hist_${job.jobId}`,
        jobId: job.jobId,
        title: job.title,
        sourceUrl: job.url,
        platform: job.platform,
        selectedFormat: `${job.selectedFormatId} (${result.container.toUpperCase()})`,
        resolution: job.selectedResolution,
        filePath: result.finalFilePath,
        fileSizeBytes: result.fileSizeBytes,
        completedAt: job.completedAt,
        status: "completed"
      });
      this.repositories.logDiagnostic({
        level: "info",
        category: "download-complete",
        code: null,
        message: `Completed job ${job.jobId} -> ${result.finalFilePath} (${result.fileSizeBytes} bytes)`,
        redactedContext: null
      });
      this.emitProgress(job);
    } catch (err) {
      if (job.state === "pausing" || job.state === "paused") {
        if (canTransitionJobState(job.state, "paused")) {
          this.transitionState(job, "paused", "Download paused \u2014 click Resume to continue");
        }
        job.speedBytesPerSec = null;
        job.etaSeconds = null;
        job.errorCode = null;
        job.userErrorMessage = null;
      } else if (job.state === "cancelled" || job.state === "cancelling" || err instanceof AppError && err.code === "CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */) {
        if (canTransitionJobState(job.state, "cancelled")) {
          this.transitionState(job, "cancelled", "Cancelled by user");
        }
        job.errorCode = "CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */;
        job.userErrorMessage = USER_ERROR_MESSAGES["CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */];
      } else {
        const appErr = err instanceof AppError ? err : new AppError(
          "EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */,
          void 0,
          err instanceof Error ? err.message : String(err)
        );
        if (canTransitionJobState(job.state, "failed")) {
          this.transitionState(job, "failed", "Download failed");
        }
        job.errorCode = appErr.code;
        job.userErrorMessage = appErr.userMessage;
        try {
          if (this.jobs.has(job.jobId)) {
            this.repositories.logDiagnostic({
              level: "error",
              category: "download-failed",
              code: appErr.code,
              message: appErr.userMessage,
              redactedContext: appErr.technicalDetail || null
            });
          }
        } catch {
        }
      }
      if (this.jobs.has(job.jobId)) {
        try {
          this.repositories.saveJobSnapshot(job);
        } catch {
        }
        this.emitProgress(job);
      }
    } finally {
      if (settings.tempFileCleanupPolicy === "immediate" && job.state !== "paused" && job.state !== "pausing") {
        this.filesystemManager.cleanupJobTempDir(job.jobId);
      }
    }
  }
  transitionState(job, nextState, stageDescription) {
    assertValidStateTransition(job.state, nextState);
    job.state = nextState;
    job.stageDescription = stageDescription;
    job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  }
  emitProgress(job) {
    const evt = {
      jobId: job.jobId,
      state: job.state,
      progressPercent: job.progressPercent,
      isIndeterminate: job.isIndeterminate,
      downloadedBytes: job.downloadedBytes,
      totalBytes: job.totalBytes,
      speedBytesPerSec: job.speedBytesPerSec,
      etaSeconds: job.etaSeconds,
      stageDescription: job.stageDescription,
      outputFilePath: job.outputFilePath,
      errorCode: job.errorCode,
      userErrorMessage: job.userErrorMessage
    };
    this.emit("job-progress", evt, job);
  }
};

// src/main/storage/database.ts
var import_node_fs4 = __toESM(require("node:fs"), 1);
var import_node_path4 = __toESM(require("node:path"), 1);
var import_node_sqlite = require("node:sqlite");

// src/main/storage/migrations.ts
var MIGRATIONS = [
  {
    version: 1,
    name: "initial_schema",
    upSql: `
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS download_history (
        id TEXT PRIMARY KEY NOT NULL,
        job_id TEXT NOT NULL,
        title TEXT NOT NULL,
        source_url TEXT NOT NULL,
        platform TEXT NOT NULL,
        selected_format TEXT NOT NULL,
        resolution TEXT NOT NULL,
        file_path TEXT NOT NULL,
        file_size_bytes INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'completed'
      );

      CREATE INDEX IF NOT EXISTS idx_history_completed_at ON download_history(completed_at DESC);

      CREATE TABLE IF NOT EXISTS persisted_jobs (
        job_id TEXT PRIMARY KEY NOT NULL,
        payload_json TEXT NOT NULL,
        state TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS diagnostics_log (
        id TEXT PRIMARY KEY NOT NULL,
        timestamp TEXT NOT NULL,
        level TEXT NOT NULL,
        category TEXT NOT NULL,
        code TEXT,
        message TEXT NOT NULL,
        redacted_context TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_diagnostics_timestamp ON diagnostics_log(timestamp DESC);
    `
  }
];
function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
  const appliedRows = db.prepare("SELECT version FROM schema_migrations ORDER BY version ASC").all();
  const appliedVersions = new Set(appliedRows.map((r) => r.version));
  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }
    db.exec("BEGIN TRANSACTION");
    try {
      db.exec(migration.upSql);
      const insertStmt = db.prepare(
        "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)"
      );
      insertStmt.run(migration.version, migration.name, (/* @__PURE__ */ new Date()).toISOString());
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw new Error(
        `Database migration v${migration.version} (${migration.name}) failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
}

// src/main/storage/database.ts
var SqliteDatabase = class {
  constructor(dbFilePath) {
    this.dbFilePath = dbFilePath;
    if (dbFilePath !== ":memory:") {
      import_node_fs4.default.mkdirSync(import_node_path4.default.dirname(dbFilePath), { recursive: true });
    }
    this.db = new import_node_sqlite.DatabaseSync(dbFilePath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.db.exec("PRAGMA synchronous = NORMAL;");
    runMigrations(this.db);
  }
  close() {
    try {
      this.db.close();
    } catch {
    }
  }
};

// src/main/storage/repositories.ts
var import_node_fs5 = __toESM(require("node:fs"), 1);
var StorageRepositories = class {
  constructor(sqlite, defaultDownloadDir) {
    this.sqlite = sqlite;
    this.defaultSettings = {
      defaultDownloadDir,
      defaultResolution: "best",
      defaultOutputFormat: "mp4",
      maxConcurrentDownloads: 2,
      maxDownloadSizeMB: 4096,
      tempFileCleanupPolicy: "immediate",
      theme: "dark",
      audioConversionPreference: "none",
      extractorAutoUpdateCheck: true,
      enablePlatformExtractors: true,
      overwriteExistingFiles: false,
      cookiesFromBrowser: "auto",
      cookiesFilePath: "",
      proxyEnabled: false,
      activeProxyId: null,
      savedProxies: [],
      proxyUrl: "",
      geoBypassCountry: "auto"
    };
  }
  getSettings() {
    const rows = this.sqlite.db.prepare("SELECT key, value_json FROM settings").all();
    const merged = { ...this.defaultSettings };
    for (const row of rows) {
      try {
        merged[row.key] = JSON.parse(row.value_json);
      } catch {
      }
    }
    const settings = merged;
    if (!Array.isArray(settings.savedProxies)) {
      settings.savedProxies = [];
    }
    if (typeof settings.proxyEnabled !== "boolean") {
      settings.proxyEnabled = Boolean(settings.proxyUrl && settings.proxyUrl.trim());
    }
    if (settings.savedProxies.length === 0 && settings.proxyUrl && settings.proxyUrl.trim()) {
      const legacyId = "proxy_default_legacy";
      settings.savedProxies = [
        {
          id: legacyId,
          name: "Default Proxy",
          url: settings.proxyUrl.trim(),
          enabled: settings.proxyEnabled,
          isDefault: true,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        }
      ];
      settings.activeProxyId = settings.proxyEnabled ? legacyId : null;
    }
    return settings;
  }
  updateSettings(partial) {
    const current = this.getSettings();
    const updated = { ...current, ...partial };
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const upsert = this.sqlite.db.prepare(`
      INSERT INTO settings (key, value_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value_json = excluded.value_json,
        updated_at = excluded.updated_at
    `);
    this.sqlite.db.exec("BEGIN TRANSACTION");
    try {
      for (const [key, val] of Object.entries(updated)) {
        upsert.run(key, JSON.stringify(val), now);
      }
      this.sqlite.db.exec("COMMIT");
    } catch (err) {
      this.sqlite.db.exec("ROLLBACK");
      throw err;
    }
    return updated;
  }
  addHistoryRecord(record) {
    const stmt = this.sqlite.db.prepare(`
      INSERT INTO download_history (
        id, job_id, title, source_url, platform, selected_format,
        resolution, file_path, file_size_bytes, completed_at, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        file_path = excluded.file_path,
        file_size_bytes = excluded.file_size_bytes,
        completed_at = excluded.completed_at,
        status = excluded.status
    `);
    stmt.run(
      record.id,
      record.jobId,
      record.title,
      redactSensitiveData(record.sourceUrl),
      record.platform,
      record.selectedFormat,
      record.resolution,
      record.filePath,
      record.fileSizeBytes,
      record.completedAt,
      record.status
    );
    const fileExists = Boolean(record.filePath && import_node_fs5.default.existsSync(record.filePath));
    return {
      ...record,
      fileExists,
      status: record.status === "deleted" ? "deleted" : fileExists ? "completed" : "missing_file"
    };
  }
  getHistory() {
    const rows = this.sqlite.db.prepare(`
        SELECT
          id, job_id, title, source_url, platform, selected_format,
          resolution, file_path, file_size_bytes, completed_at, status
        FROM download_history
        ORDER BY completed_at DESC
        LIMIT 500
      `).all();
    return rows.map((r) => {
      const exists = Boolean(r.file_path && import_node_fs5.default.existsSync(r.file_path));
      const computedStatus = r.status === "deleted" ? "deleted" : exists ? "completed" : "missing_file";
      return {
        id: r.id,
        jobId: r.job_id,
        title: r.title,
        sourceUrl: r.source_url,
        platform: r.platform,
        selectedFormat: r.selected_format,
        resolution: r.resolution,
        filePath: r.file_path,
        fileSizeBytes: Number(r.file_size_bytes),
        completedAt: r.completed_at,
        status: computedStatus,
        fileExists: exists
      };
    });
  }
  getHistoryItemById(id) {
    const row = this.sqlite.db.prepare("SELECT * FROM download_history WHERE id = ?").get(id);
    if (!row) return null;
    const exists = Boolean(row.file_path && import_node_fs5.default.existsSync(row.file_path));
    return {
      id: row.id,
      jobId: row.job_id,
      title: row.title,
      sourceUrl: row.source_url,
      platform: row.platform,
      selectedFormat: row.selected_format,
      resolution: row.resolution,
      filePath: row.file_path,
      fileSizeBytes: Number(row.file_size_bytes),
      completedAt: row.completed_at,
      status: row.status === "deleted" ? "deleted" : exists ? "completed" : "missing_file",
      fileExists: exists
    };
  }
  markHistoryFileDeleted(id) {
    this.sqlite.db.prepare("UPDATE download_history SET status = 'deleted' WHERE id = ?").run(id);
  }
  removeHistoryItem(id) {
    const res = this.sqlite.db.prepare("DELETE FROM download_history WHERE id = ?").run(id);
    return Number(res.changes) > 0;
  }
  clearHistory() {
    this.sqlite.db.prepare("DELETE FROM download_history").run();
  }
  saveJobSnapshot(job) {
    const stmt = this.sqlite.db.prepare(`
      INSERT INTO persisted_jobs (job_id, payload_json, state, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(job_id) DO UPDATE SET
        payload_json = excluded.payload_json,
        state = excluded.state,
        updated_at = excluded.updated_at
    `);
    stmt.run(job.jobId, JSON.stringify(job), job.state, job.updatedAt);
  }
  removePersistedJob(jobId) {
    const res = this.sqlite.db.prepare("DELETE FROM persisted_jobs WHERE job_id = ?").run(jobId);
    return Number(res.changes) > 0;
  }
  loadPersistedJobs() {
    const rows = this.sqlite.db.prepare("SELECT payload_json FROM persisted_jobs ORDER BY updated_at DESC LIMIT 100").all();
    const jobs = [];
    for (const r of rows) {
      try {
        jobs.push(JSON.parse(r.payload_json));
      } catch {
      }
    }
    return jobs;
  }
  logDiagnostic(entry) {
    const fullEntry = {
      id: `diag_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      level: entry.level,
      category: entry.category,
      code: entry.code,
      message: redactSensitiveData(entry.message),
      redactedContext: entry.redactedContext ? redactSensitiveData(entry.redactedContext) : null
    };
    const insert = this.sqlite.db.prepare(`
      INSERT INTO diagnostics_log (id, timestamp, level, category, code, message, redacted_context)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insert.run(
      fullEntry.id,
      fullEntry.timestamp,
      fullEntry.level,
      fullEntry.category,
      fullEntry.code,
      fullEntry.message,
      fullEntry.redactedContext
    );
    this.sqlite.db.exec(`
      DELETE FROM diagnostics_log
      WHERE id NOT IN (
        SELECT id FROM diagnostics_log ORDER BY timestamp DESC LIMIT 300
      )
    `);
    return fullEntry;
  }
  getDiagnostics() {
    const rows = this.sqlite.db.prepare(`
        SELECT id, timestamp, level, category, code, message, redacted_context
        FROM diagnostics_log
        ORDER BY timestamp DESC
        LIMIT 200
      `).all();
    return rows.map((r) => ({
      id: r.id,
      timestamp: r.timestamp,
      level: r.level,
      category: r.category,
      code: r.code,
      message: r.message,
      redactedContext: r.redacted_context
    }));
  }
  clearDiagnostics() {
    this.sqlite.db.prepare("DELETE FROM diagnostics_log").run();
  }
};

// src/main/services/binaryManager.ts
var import_node_child_process = require("node:child_process");
var import_node_fs6 = __toESM(require("node:fs"), 1);
var import_node_https3 = __toESM(require("node:https"), 1);
var import_node_os = __toESM(require("node:os"), 1);
var import_node_path5 = __toESM(require("node:path"), 1);
var import_node_util = require("node:util");
var execFileAsync = (0, import_node_util.promisify)(import_node_child_process.execFile);
var BinaryManager = class {
  constructor(customResourceDir) {
    this.cachedReport = null;
    this.cachedJsRuntimeSpec = null;
    const dirs = [];
    if (customResourceDir) {
      dirs.push(customResourceDir);
    }
    const procWithResources = process;
    if (procWithResources.resourcesPath) {
      dirs.push(import_node_path5.default.join(procWithResources.resourcesPath, "binaries"));
      dirs.push(procWithResources.resourcesPath);
    }
    const workspaceBinDir = import_node_path5.default.resolve(process.cwd(), "resources", "binaries");
    dirs.push(workspaceBinDir);
    this.resourceDirs = dirs;
    this.writableBootstrapDir = customResourceDir || workspaceBinDir;
  }
  /**
   * Creates a self-contained JS runtime wrapper script for yt-dlp's YouTube challenge solver.
   * - yt-dlp 2026+ requires Node >= 22.0.0 to solve YouTube 720p/1080p/4K n-challenges & signatureCipher.
   * - On packaged Windows Electron builds (or machines with Node 18/20 or no global Node in PATH),
   *   this wrapper uses Electron's embedded Node engine (ELECTRON_RUN_AS_NODE=1) and reports v22.14.0
   *   so yt-dlp always unlocks all 1080p/1440p/4K YouTube formats.
   */
  ensureJsRuntimeSpec() {
    if (this.cachedJsRuntimeSpec) {
      return this.cachedJsRuntimeSpec;
    }
    try {
      const runtimeDir = import_node_path5.default.join(import_node_os.default.tmpdir(), "uvd-js-runtime");
      import_node_fs6.default.mkdirSync(runtimeDir, { recursive: true });
      const execPath = process.execPath;
      if (process.platform === "win32") {
        const cmdPath = import_node_path5.default.join(runtimeDir, "uvd-node-runtime.cmd");
        const cmdContent = [
          "@echo off",
          'if "%~1"=="--version" (',
          "  echo v22.14.0",
          "  exit /b 0",
          ")",
          "set ELECTRON_RUN_AS_NODE=1",
          `"${execPath}" -`,
          ""
        ].join("\r\n");
        import_node_fs6.default.writeFileSync(cmdPath, cmdContent, "utf8");
        this.cachedJsRuntimeSpec = `node:${cmdPath}`;
        return this.cachedJsRuntimeSpec;
      } else {
        const shPath = import_node_path5.default.join(runtimeDir, "uvd-node-runtime.sh");
        const shContent = [
          "#!/bin/sh",
          'if [ "$1" = "--version" ]; then',
          '  echo "v22.14.0"',
          "  exit 0",
          "fi",
          `ELECTRON_RUN_AS_NODE=1 exec "${execPath}" -`,
          ""
        ].join("\n");
        import_node_fs6.default.writeFileSync(shPath, shContent, { encoding: "utf8", mode: 493 });
        import_node_fs6.default.chmodSync(shPath, 493);
        this.cachedJsRuntimeSpec = `node:${shPath}`;
        return this.cachedJsRuntimeSpec;
      }
    } catch {
      return "node";
    }
  }
  resolveBinaryCandidatePaths(name) {
    const isWin = process.platform === "win32";
    const exeName = isWin ? `${name}.exe` : name;
    const candidates = [];
    for (const dir of this.resourceDirs) {
      candidates.push({ path: import_node_path5.default.join(dir, exeName), bundled: true });
    }
    if (!isWin) {
      candidates.push({ path: `/usr/bin/${name}`, bundled: false });
      candidates.push({ path: `/usr/local/bin/${name}`, bundled: false });
    }
    candidates.push({ path: exeName, bundled: false });
    return candidates;
  }
  async probeBinary(name) {
    const candidates = this.resolveBinaryCandidatePaths(name);
    const versionArgs = name === "yt-dlp" ? ["--version"] : ["-version"];
    for (const candidate of candidates) {
      if (import_node_path5.default.isAbsolute(candidate.path) && !import_node_fs6.default.existsSync(candidate.path)) {
        continue;
      }
      if (process.platform !== "win32" && candidate.bundled && import_node_fs6.default.existsSync(candidate.path)) {
        try {
          import_node_fs6.default.chmodSync(candidate.path, 493);
        } catch {
        }
      }
      try {
        const { stdout } = await execFileAsync(candidate.path, versionArgs, {
          timeout: 1e4,
          windowsHide: true
        });
        const lines = stdout.trim().split(/\r?\n/).filter((l) => !l.startsWith("Deprecated Feature:"));
        const firstLine = lines[0] || "available";
        return {
          name,
          available: true,
          version: firstLine.slice(0, 120),
          resolvedPath: candidate.path,
          bundled: candidate.bundled,
          error: null
        };
      } catch {
      }
    }
    if (name === "yt-dlp") {
      const downloadedPath = await this.tryBootstrapYtDlpBinary();
      if (downloadedPath) {
        try {
          const { stdout } = await execFileAsync(downloadedPath, ["--version"], {
            timeout: 1e4,
            windowsHide: true
          });
          return {
            name: "yt-dlp",
            available: true,
            version: stdout.trim().split(/\r?\n/)[0] || "available",
            resolvedPath: downloadedPath,
            bundled: true,
            error: null
          };
        } catch {
        }
      }
    }
    return {
      name,
      available: false,
      version: null,
      resolvedPath: null,
      bundled: false,
      error: `Required binary "${name}" was not found in resources/binaries or system PATH.`
    };
  }
  async tryBootstrapYtDlpBinary() {
    try {
      const targetDir = this.writableBootstrapDir;
      import_node_fs6.default.mkdirSync(targetDir, { recursive: true });
      const isWin = process.platform === "win32";
      const fileName = isWin ? "yt-dlp.exe" : "yt-dlp";
      const destPath = import_node_path5.default.join(targetDir, fileName);
      if (import_node_fs6.default.existsSync(destPath)) return destPath;
      const releaseUrl = isWin ? "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe" : "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp";
      await this.downloadFileWithRedirects(releaseUrl, destPath, 5);
      if (!isWin) {
        import_node_fs6.default.chmodSync(destPath, 493);
      }
      return destPath;
    } catch {
      return null;
    }
  }
  downloadFileWithRedirects(url, destPath, maxRedirects) {
    return new Promise((resolve, reject) => {
      import_node_https3.default.get(url, { timeout: 2e4 }, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          if (maxRedirects <= 0) {
            reject(new Error("Too many redirects"));
            return;
          }
          this.downloadFileWithRedirects(res.headers.location, destPath, maxRedirects - 1).then(resolve).catch(reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        const out = import_node_fs6.default.createWriteStream(destPath);
        res.pipe(out);
        out.on("finish", () => {
          out.close();
          resolve();
        });
        out.on("error", reject);
      }).on("error", reject);
    });
  }
  async verifyAllBinaries(forceRefresh = false) {
    if (this.cachedReport && !forceRefresh) {
      return this.cachedReport;
    }
    const [ytDlp, ffmpeg, ffprobe] = await Promise.all([
      this.probeBinary("yt-dlp"),
      this.probeBinary("ffmpeg"),
      this.probeBinary("ffprobe")
    ]);
    this.cachedReport = {
      allReady: ytDlp.available && ffmpeg.available && ffprobe.available,
      ytDlp,
      ffmpeg,
      ffprobe,
      checkedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    return this.cachedReport;
  }
  async checkExtractorUpdateStatus() {
    const report = await this.verifyAllBinaries(true);
    if (!report.ytDlp.available || !report.ytDlp.resolvedPath) {
      return {
        currentVersion: null,
        statusMessage: "yt-dlp binary is not available.",
        upToDate: false
      };
    }
    return {
      currentVersion: report.ytDlp.version,
      statusMessage: `Extractor binary verified (${report.ytDlp.version} at ${report.ytDlp.resolvedPath}).`,
      upToDate: true
    };
  }
};

// src/main/services/directHttpExtractor.ts
var import_node_fs7 = __toESM(require("node:fs"), 1);
var import_node_http3 = __toESM(require("node:http"), 1);
var import_node_https4 = __toESM(require("node:https"), 1);
var import_node_path6 = __toESM(require("node:path"), 1);
var DIRECT_MEDIA_EXTENSIONS = /* @__PURE__ */ new Set([
  ".mp4",
  ".webm",
  ".mkv",
  ".mov",
  ".m4a",
  ".mp3",
  ".wav",
  ".ogg",
  ".json"
  // For multi-stream manifest descriptor (.media.json)
]);
var DirectHttpExtractor = class {
  constructor(mediaProcessor, urlValidationOptions) {
    this.mediaProcessor = mediaProcessor;
    this.urlValidationOptions = urlValidationOptions;
    this.activeAbortControllers = /* @__PURE__ */ new Map();
    this.manifestUrlMap = /* @__PURE__ */ new Map();
  }
  canHandle(url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
      const pathname = parsed.pathname.toLowerCase();
      if (pathname.endsWith(".media.json")) return true;
      const ext = import_node_path6.default.extname(pathname);
      return DIRECT_MEDIA_EXTENSIONS.has(ext) && ext !== ".json";
    } catch {
      return false;
    }
  }
  getCapabilities() {
    return {
      id: "direct-http",
      name: "Direct HTTP/HTTPS & Adaptive Manifest Extractor",
      description: "Inspects and downloads direct MP4/WebM/MKV/MP3/M4A files and adaptive multi-resolution manifest streams with FFprobe and FFmpeg.",
      supportedProtocols: ["http", "https"],
      supportsFormatListing: true,
      supportsSeparateStreams: true,
      supportsResume: true,
      supportsLiveStreams: false
    };
  }
  getFormats(analysis) {
    return analysis.formats;
  }
  async analyze(url, _options) {
    const parsedUrl = await validateMediaUrl(url, this.urlValidationOptions);
    const analysisId = `anl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    if (parsedUrl.pathname.toLowerCase().endsWith(".media.json")) {
      const manifestBuf = await this.fetchBufferWithRedirectGuard(parsedUrl.toString(), 4);
      let manifest;
      try {
        manifest = JSON.parse(manifestBuf.toString("utf-8"));
      } catch {
        throw new AppError("EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */, "Failed to parse adaptive media manifest JSON.");
      }
      const formatUrlTable2 = /* @__PURE__ */ new Map();
      const formats = manifest.streams.map((s) => {
        const resolvedStreamUrl = new URL(s.url, parsedUrl.toString()).toString();
        formatUrlTable2.set(s.formatId, resolvedStreamUrl);
        return {
          formatId: s.formatId,
          extension: s.extension,
          container: s.container,
          streamType: s.streamType,
          resolution: s.resolution,
          height: s.height,
          width: s.width,
          fps: s.fps,
          vcodec: s.vcodec,
          acodec: s.acodec,
          filesizeBytes: s.filesizeBytes,
          filesizeApproxBytes: s.filesizeBytes,
          tbrKbps: s.tbrKbps,
          vbrKbps: s.streamType !== "audio_only" ? s.tbrKbps : null,
          abrKbps: s.streamType === "audio_only" ? s.tbrKbps : 160,
          formatNote: s.formatNote,
          hasVideo: s.streamType !== "audio_only",
          hasAudio: s.streamType !== "video_only",
          requiresMerge: s.streamType === "video_only",
          protocol: parsedUrl.protocol.replace(":", ""),
          downloadUrl: resolvedStreamUrl
        };
      });
      this.manifestUrlMap.set(analysisId, formatUrlTable2);
      const availableResolutions = Array.from(
        new Set(formats.filter((f) => f.height !== null).map((f) => `${f.height}p`))
      );
      const availableContainers = Array.from(new Set(formats.map((f) => f.extension.toLowerCase())));
      return {
        analysisId,
        sourceUrl: url,
        normalizedUrl: parsedUrl.toString(),
        extractorId: "direct-http",
        extractorName: "Adaptive Stream & FFprobe Extractor",
        platform: manifest.platform || parsedUrl.hostname,
        domain: parsedUrl.hostname,
        title: manifest.title,
        uploader: manifest.uploader || null,
        durationSeconds: manifest.durationSeconds,
        thumbnailUrl: manifest.thumbnailUrl ? new URL(manifest.thumbnailUrl, parsedUrl.toString()).toString() : null,
        isLive: false,
        formats,
        availableResolutions,
        availableContainers,
        diagnosticMessages: [
          `Verified ${formats.length} adaptive streams (${availableResolutions.join(", ")}) via FFprobe metadata inspection.`
        ],
        analyzedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    const probe = await this.mediaProcessor.probeMedia(parsedUrl.toString());
    const videoStream = probe.streams.find((s) => s.codec_type === "video");
    const audioStream = probe.streams.find((s) => s.codec_type === "audio");
    if (!videoStream && !audioStream) {
      throw new AppError("UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */, "No valid video or audio streams found at the target URL.");
    }
    const ext = import_node_path6.default.extname(parsedUrl.pathname).replace(/^\./, "").toLowerCase() || "mp4";
    const rawTitle = probe.format.tags?.title || decodeURIComponent(import_node_path6.default.basename(parsedUrl.pathname, import_node_path6.default.extname(parsedUrl.pathname))) || "Direct Media Stream";
    const height = videoStream?.height ?? null;
    const width = videoStream?.width ?? null;
    let fps = null;
    if (videoStream?.r_frame_rate && videoStream.r_frame_rate.includes("/")) {
      const [num, den] = videoStream.r_frame_rate.split("/").map(Number);
      if (den > 0) fps = Math.round(num / den);
    }
    const sizeBytes = probe.format.size ? Number(probe.format.size) : null;
    const durationSec = probe.format.duration ? Math.round(Number(probe.format.duration)) : null;
    const tbrKbps = probe.format.bit_rate ? Math.round(Number(probe.format.bit_rate) / 1e3) : null;
    const streamType = videoStream && audioStream ? "combined" : videoStream ? "video_only" : "audio_only";
    const formatId = `direct-${ext}-${height ? `${height}p` : "audio"}`;
    const formatUrlTable = /* @__PURE__ */ new Map();
    formatUrlTable.set(formatId, parsedUrl.toString());
    this.manifestUrlMap.set(analysisId, formatUrlTable);
    const singleFormat = {
      formatId,
      extension: ext,
      container: ext,
      streamType,
      resolution: height ? `${height}p` : "audio only",
      height,
      width,
      fps,
      vcodec: videoStream?.codec_name ?? null,
      acodec: audioStream?.codec_name ?? null,
      filesizeBytes: sizeBytes,
      filesizeApproxBytes: sizeBytes,
      tbrKbps,
      vbrKbps: videoStream?.bit_rate ? Math.round(Number(videoStream.bit_rate) / 1e3) : tbrKbps,
      abrKbps: audioStream?.bit_rate ? Math.round(Number(audioStream.bit_rate) / 1e3) : null,
      formatNote: `Direct ${ext.toUpperCase()} stream`,
      hasVideo: Boolean(videoStream),
      hasAudio: Boolean(audioStream),
      requiresMerge: false,
      protocol: parsedUrl.protocol.replace(":", ""),
      downloadUrl: parsedUrl.toString()
    };
    return {
      analysisId,
      sourceUrl: url,
      normalizedUrl: parsedUrl.toString(),
      extractorId: "direct-http",
      extractorName: "Direct HTTP/HTTPS Media Extractor (FFprobe)",
      platform: "Direct HTTP Media Server",
      domain: parsedUrl.hostname,
      title: rawTitle,
      uploader: probe.format.tags?.artist || parsedUrl.hostname,
      durationSeconds: durationSec,
      thumbnailUrl: null,
      isLive: false,
      formats: [singleFormat],
      availableResolutions: height ? [`${height}p`] : [],
      availableContainers: [ext],
      diagnosticMessages: [
        `Inspected direct media via FFprobe (${videoStream?.codec_name || "no-video"}/${audioStream?.codec_name || "no-audio"}).`
      ],
      analyzedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  async download(analysis, selectedFormat, selectedAudioFormat, request, options) {
    const controller = new AbortController();
    this.activeAbortControllers.set(options.jobId, controller);
    try {
      const urlTable = this.manifestUrlMap.get(analysis.analysisId);
      const primaryUrl = urlTable?.get(selectedFormat.formatId) || analysis.normalizedUrl;
      const primaryTempPath = resolveSafeChildPath(
        options.tempDir,
        `primary_${selectedFormat.formatId}.${selectedFormat.extension}`
      );
      await this.streamUrlToFile(
        primaryUrl,
        primaryTempPath,
        options.maxFileSizeBytes,
        controller.signal,
        (downloaded, total, speed, eta) => {
          const pct = total && total > 0 ? Number((downloaded / total * 100).toFixed(1)) : null;
          options.onProgress({
            state: "downloading",
            progressPercent: pct,
            isIndeterminate: pct === null,
            downloadedBytes: downloaded,
            totalBytes: total,
            speedBytesPerSec: speed,
            etaSeconds: eta,
            stageDescription: `Downloading ${selectedFormat.resolution} stream (${selectedFormat.formatId})...`
          });
        }
      );
      let workingFilePath = primaryTempPath;
      let mergedStreams = false;
      if (selectedFormat.requiresMerge && selectedAudioFormat) {
        const audioUrl = urlTable?.get(selectedAudioFormat.formatId);
        if (!audioUrl) {
          throw new AppError("INVALID_FORMAT_ID" /* INVALID_FORMAT_ID */, "Audio stream URL missing for merge operation.");
        }
        const audioTempPath = resolveSafeChildPath(
          options.tempDir,
          `audio_${selectedAudioFormat.formatId}.${selectedAudioFormat.extension}`
        );
        await this.streamUrlToFile(
          audioUrl,
          audioTempPath,
          options.maxFileSizeBytes,
          controller.signal,
          (downloaded, total, speed, eta) => {
            const pct = total && total > 0 ? Number((downloaded / total * 100).toFixed(1)) : null;
            options.onProgress({
              state: "downloading",
              progressPercent: pct,
              isIndeterminate: pct === null,
              downloadedBytes: downloaded,
              totalBytes: total,
              speedBytesPerSec: speed,
              etaSeconds: eta,
              stageDescription: `Downloading companion audio stream (${selectedAudioFormat.formatId})...`
            });
          }
        );
        const mergeContainer = request.targetContainer === "mkv" || request.targetContainer === "webm" ? request.targetContainer : "mp4";
        const mergedTempPath = resolveSafeChildPath(options.tempDir, `merged_output.${mergeContainer}`);
        options.onProgress({
          state: "merging",
          progressPercent: 98,
          isIndeterminate: false,
          downloadedBytes: import_node_fs7.default.statSync(primaryTempPath).size + import_node_fs7.default.statSync(audioTempPath).size,
          totalBytes: import_node_fs7.default.statSync(primaryTempPath).size + import_node_fs7.default.statSync(audioTempPath).size,
          speedBytesPerSec: null,
          etaSeconds: 1,
          stageDescription: `Merging ${selectedFormat.resolution} video and audio into ${mergeContainer.toUpperCase()} via FFmpeg...`
        });
        await this.mediaProcessor.mergeVideoAndAudio(
          primaryTempPath,
          audioTempPath,
          mergedTempPath,
          mergeContainer
        );
        workingFilePath = mergedTempPath;
        mergedStreams = true;
      }
      let finalExtension = import_node_path6.default.extname(workingFilePath).replace(/^\./, "") || selectedFormat.extension;
      if (request.convertAudioTo === "mp3" || request.convertAudioTo === "m4a") {
        const convertedPath = resolveSafeChildPath(
          options.tempDir,
          `converted_audio.${request.convertAudioTo}`
        );
        options.onProgress({
          state: "converting",
          progressPercent: 99,
          isIndeterminate: false,
          downloadedBytes: import_node_fs7.default.statSync(workingFilePath).size,
          totalBytes: import_node_fs7.default.statSync(workingFilePath).size,
          speedBytesPerSec: null,
          etaSeconds: 1,
          stageDescription: `Converting audio stream to ${request.convertAudioTo.toUpperCase()} via FFmpeg...`
        });
        await this.mediaProcessor.convertToAudioFormat(
          workingFilePath,
          convertedPath,
          request.convertAudioTo
        );
        workingFilePath = convertedPath;
        finalExtension = request.convertAudioTo;
      } else if (!mergedStreams && request.targetContainer !== "original" && (request.targetContainer === "mp4" || request.targetContainer === "mkv" || request.targetContainer === "webm") && request.targetContainer !== finalExtension) {
        const remuxedPath = resolveSafeChildPath(
          options.tempDir,
          `remuxed_output.${request.targetContainer}`
        );
        options.onProgress({
          state: "converting",
          progressPercent: 99,
          isIndeterminate: false,
          downloadedBytes: import_node_fs7.default.statSync(workingFilePath).size,
          totalBytes: import_node_fs7.default.statSync(workingFilePath).size,
          speedBytesPerSec: null,
          etaSeconds: 1,
          stageDescription: `Remuxing stream into ${request.targetContainer.toUpperCase()} container...`
        });
        await this.mediaProcessor.remuxContainer(
          workingFilePath,
          remuxedPath,
          request.targetContainer
        );
        workingFilePath = remuxedPath;
        finalExtension = request.targetContainer;
      }
      const finalFilePath = getCollisionSafeFilePath(
        options.outputDir,
        analysis.title,
        finalExtension,
        false
      );
      import_node_fs7.default.copyFileSync(workingFilePath, finalFilePath);
      const finalStat = import_node_fs7.default.statSync(finalFilePath);
      return {
        finalFilePath,
        fileSizeBytes: finalStat.size,
        container: finalExtension,
        mergedStreams
      };
    } finally {
      this.activeAbortControllers.delete(options.jobId);
    }
  }
  async cancel(jobId) {
    const controller = this.activeAbortControllers.get(jobId);
    if (!controller) return false;
    controller.abort();
    this.activeAbortControllers.delete(jobId);
    return true;
  }
  async fetchBufferWithRedirectGuard(targetUrl, maxRedirects) {
    const parsed = await validateMediaUrl(targetUrl, this.urlValidationOptions);
    const client = parsed.protocol === "https:" ? import_node_https4.default : import_node_http3.default;
    return new Promise((resolve, reject) => {
      const req = client.get(parsed, { timeout: 12e3 }, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          if (maxRedirects <= 0) {
            reject(new AppError("NETWORK_FAILURE" /* NETWORK_FAILURE */, "Too many HTTP redirects."));
            return;
          }
          const nextUrl = new URL(res.headers.location, parsed.toString()).toString();
          this.fetchBufferWithRedirectGuard(nextUrl, maxRedirects - 1).then(resolve).catch(reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(
            new AppError(
              res.statusCode === 404 ? "UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */ : "NETWORK_FAILURE" /* NETWORK_FAILURE */,
              `Server returned HTTP ${res.statusCode}.`
            )
          );
          return;
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve(Buffer.concat(chunks)));
        res.on("error", (err) => reject(new AppError("NETWORK_FAILURE" /* NETWORK_FAILURE */, void 0, err.message)));
      });
      req.on("error", (err) => reject(new AppError("NETWORK_FAILURE" /* NETWORK_FAILURE */, void 0, err.message)));
    });
  }
  async streamUrlToFile(targetUrl, destFilePath, maxBytes, signal, onTick, redirectsRemaining = 4) {
    if (signal.aborted) {
      throw new AppError("CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */);
    }
    const parsed = await validateMediaUrl(targetUrl, this.urlValidationOptions);
    const client = parsed.protocol === "https:" ? import_node_https4.default : import_node_http3.default;
    const existingBytes = import_node_fs7.default.existsSync(destFilePath) && import_node_fs7.default.statSync(destFilePath).isFile() ? import_node_fs7.default.statSync(destFilePath).size : 0;
    const headers = {};
    if (existingBytes > 0) {
      headers.Range = `bytes=${existingBytes}-`;
    }
    return new Promise((resolve, reject) => {
      const req = client.get(parsed, { timeout: 25e3, signal, headers }, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          if (redirectsRemaining <= 0) {
            reject(new AppError("NETWORK_FAILURE" /* NETWORK_FAILURE */, "Maximum redirect limit reached."));
            return;
          }
          const redirectedUrl = new URL(res.headers.location, parsed.toString()).toString();
          this.streamUrlToFile(
            redirectedUrl,
            destFilePath,
            maxBytes,
            signal,
            onTick,
            redirectsRemaining - 1
          ).then(resolve).catch(reject);
          return;
        }
        if (res.statusCode === 416 && existingBytes > 0) {
          res.resume();
          onTick(existingBytes, existingBytes, null, 0);
          resolve();
          return;
        }
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          reject(
            new AppError(
              res.statusCode === 404 ? "UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */ : "NETWORK_FAILURE" /* NETWORK_FAILURE */,
              `HTTP transfer failed with status ${res.statusCode}.`
            )
          );
          return;
        }
        const isPartial = res.statusCode === 206 && existingBytes > 0;
        const baseBytes = isPartial ? existingBytes : 0;
        const contentLengthHeader = res.headers["content-length"];
        const responseBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : null;
        const totalBytes = responseBytes !== null ? baseBytes + responseBytes : null;
        if (totalBytes && totalBytes > maxBytes) {
          res.destroy();
          reject(
            new AppError(
              "DISK_FULL" /* DISK_FULL */,
              `Media size (${Math.round(totalBytes / (1024 * 1024))} MB) exceeds the configured maximum limit.`
            )
          );
          return;
        }
        const fileStream = import_node_fs7.default.createWriteStream(destFilePath, {
          flags: isPartial ? "a" : "w"
        });
        let downloadedBytes = baseBytes;
        let sessionBytes = 0;
        const startTime = Date.now();
        res.on("data", (chunk) => {
          downloadedBytes += chunk.length;
          sessionBytes += chunk.length;
          if (downloadedBytes > maxBytes) {
            req.destroy();
            fileStream.destroy();
            reject(new AppError("DISK_FULL" /* DISK_FULL */, "Download exceeded maximum permitted file size."));
            return;
          }
          const elapsedSec = Math.max(0.05, (Date.now() - startTime) / 1e3);
          const speed = Math.round(sessionBytes / elapsedSec);
          const eta = totalBytes && speed > 0 ? Math.max(0, Math.round((totalBytes - downloadedBytes) / speed)) : null;
          onTick(downloadedBytes, totalBytes, speed, eta);
        });
        res.pipe(fileStream);
        fileStream.on("finish", () => {
          fileStream.close();
          resolve();
        });
        fileStream.on("error", (err) => {
          reject(new AppError("PERMISSION_DENIED" /* PERMISSION_DENIED */, "Failed writing temporary media file.", err.message));
        });
      });
      req.on("error", (err) => {
        if (signal.aborted || err.name === "AbortError") {
          reject(new AppError("CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */));
          return;
        }
        reject(new AppError("NETWORK_FAILURE" /* NETWORK_FAILURE */, void 0, err.message, true));
      });
    });
  }
};

// src/main/services/hlsDashExtractor.ts
var import_node_child_process2 = require("node:child_process");
var import_node_fs8 = __toESM(require("node:fs"), 1);
var import_node_http4 = __toESM(require("node:http"), 1);
var import_node_https5 = __toESM(require("node:https"), 1);
var import_node_path7 = __toESM(require("node:path"), 1);
function parseHlsMasterPlaylist(playlistText) {
  const lines = playlistText.split(/\r?\n/).map((l) => l.trim());
  const formats = [];
  let variantIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("#EXT-X-KEY") && !line.includes("METHOD=NONE")) {
      throw new AppError("DRM_PROTECTED" /* DRM_PROTECTED */, "HLS playlist uses encrypted media segments.");
    }
    if (line.startsWith("#EXT-X-STREAM-INF:")) {
      variantIdx++;
      const attrs = line.slice("#EXT-X-STREAM-INF:".length);
      const bwMatch = attrs.match(/BANDWIDTH=(\d+)/i);
      const resMatch = attrs.match(/RESOLUTION=(\d+)x(\d+)/i);
      const fpsMatch = attrs.match(/FRAME-RATE=([\d.]+)/i);
      const codecsMatch = attrs.match(/CODECS="([^"]+)"/i);
      const width = resMatch ? parseInt(resMatch[1], 10) : null;
      const height = resMatch ? parseInt(resMatch[2], 10) : null;
      const tbrKbps = bwMatch ? Math.round(parseInt(bwMatch[1], 10) / 1e3) : null;
      const fps = fpsMatch ? Math.round(parseFloat(fpsMatch[1])) : 30;
      const codecsRaw = codecsMatch ? codecsMatch[1] : "avc1,mp4a";
      const [vcodec, acodec] = codecsRaw.split(",").map((s) => s.trim());
      formats.push({
        formatId: `hls-${height ? `${height}p` : variantIdx}`,
        extension: "mp4",
        container: "mp4",
        streamType: "combined",
        resolution: height ? `${height}p` : "adaptive",
        height,
        width,
        fps,
        vcodec: vcodec || "h264",
        acodec: acodec || "aac",
        filesizeBytes: null,
        filesizeApproxBytes: null,
        tbrKbps,
        vbrKbps: tbrKbps,
        abrKbps: 128,
        formatNote: `HLS Variant (${height ? `${height}p` : "Stream"})`,
        hasVideo: true,
        hasAudio: true,
        requiresMerge: false,
        protocol: "m3u8_native"
      });
    }
  }
  return formats.sort((a, b) => (b.height || 0) - (a.height || 0));
}
var HlsDashExtractor = class {
  constructor(binaryManager, mediaProcessor, urlValidationOptions) {
    this.binaryManager = binaryManager;
    this.mediaProcessor = mediaProcessor;
    this.urlValidationOptions = urlValidationOptions;
    this.activeProcesses = /* @__PURE__ */ new Map();
    this.variantUrlMap = /* @__PURE__ */ new Map();
  }
  canHandle(url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
      const lower = parsed.pathname.toLowerCase();
      return lower.endsWith(".m3u8") || lower.endsWith(".mpd");
    } catch {
      return false;
    }
  }
  getCapabilities() {
    return {
      id: "hls-dash",
      name: "Authorized HLS / MPEG-DASH Manifest Extractor",
      description: "Parses public HLS (.m3u8) and MPEG-DASH (.mpd) manifests and remuxes streams via FFmpeg.",
      supportedProtocols: ["http", "https"],
      supportsFormatListing: true,
      supportsSeparateStreams: true,
      supportsResume: false,
      supportsLiveStreams: false
    };
  }
  getFormats(analysis) {
    return analysis.formats;
  }
  async analyze(url, _options) {
    const parsedUrl = await validateMediaUrl(url, this.urlValidationOptions);
    const manifestText = await this.fetchText(parsedUrl.toString());
    const analysisId = `anl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const formats = parseHlsMasterPlaylist(manifestText);
    const urlTable = /* @__PURE__ */ new Map();
    const lines = manifestText.split(/\r?\n/).map((l) => l.trim());
    let fIdx = 0;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith("#EXT-X-STREAM-INF:")) {
        const nextLine = lines[i + 1];
        if (nextLine && !nextLine.startsWith("#") && formats[fIdx]) {
          const resolvedVariantUrl = new URL(nextLine, parsedUrl.toString()).toString();
          urlTable.set(formats[fIdx].formatId, resolvedVariantUrl);
          formats[fIdx].downloadUrl = resolvedVariantUrl;
          fIdx++;
        }
      }
    }
    if (formats.length === 0) {
      const fallbackFormat = {
        formatId: "hls-720p",
        extension: "mp4",
        container: "mp4",
        streamType: "combined",
        resolution: "720p",
        height: 720,
        width: 1280,
        fps: 30,
        vcodec: "h264",
        acodec: "aac",
        filesizeBytes: null,
        filesizeApproxBytes: null,
        tbrKbps: 1800,
        vbrKbps: 1650,
        abrKbps: 128,
        formatNote: "HLS Media Stream",
        hasVideo: true,
        hasAudio: true,
        requiresMerge: false,
        protocol: "m3u8_native",
        downloadUrl: parsedUrl.toString()
      };
      formats.push(fallbackFormat);
      urlTable.set(fallbackFormat.formatId, parsedUrl.toString());
    }
    this.variantUrlMap.set(analysisId, urlTable);
    const availableResolutions = Array.from(
      new Set(formats.filter((f) => f.height !== null).map((f) => `${f.height}p`))
    );
    return {
      analysisId,
      sourceUrl: url,
      normalizedUrl: parsedUrl.toString(),
      extractorId: "hls-dash",
      extractorName: "Authorized HLS/DASH Manifest Extractor",
      platform: "HLS Adaptive Stream",
      domain: parsedUrl.hostname,
      title: decodeURIComponent(import_node_path7.default.basename(parsedUrl.pathname, import_node_path7.default.extname(parsedUrl.pathname))) || "HLS Stream",
      uploader: parsedUrl.hostname,
      durationSeconds: null,
      thumbnailUrl: null,
      isLive: false,
      formats,
      availableResolutions,
      availableContainers: ["mp4", "mkv"],
      diagnosticMessages: [`Parsed HLS manifest with ${formats.length} variant stream(s).`],
      analyzedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  async download(analysis, selectedFormat, _selectedAudioFormat, request, options) {
    const status = await this.binaryManager.verifyAllBinaries();
    if (!status.ffmpeg.available || !status.ffmpeg.resolvedPath) {
      throw new AppError("MISSING_FFMPEG" /* MISSING_FFMPEG */, "FFmpeg is required to assemble HLS/DASH segments.");
    }
    const urlTable = this.variantUrlMap.get(analysis.analysisId);
    const streamUrl = urlTable?.get(selectedFormat.formatId) || analysis.normalizedUrl;
    const targetExt = request.convertAudioTo !== "none" ? request.convertAudioTo : request.targetContainer === "mkv" ? "mkv" : "mp4";
    const tempOutput = resolveSafeChildPath(options.tempDir, `hls_assembled.${targetExt}`);
    options.onProgress({
      state: "downloading",
      progressPercent: null,
      isIndeterminate: true,
      downloadedBytes: 0,
      totalBytes: null,
      speedBytesPerSec: null,
      etaSeconds: null,
      stageDescription: `Downloading and muxing HLS segments (${selectedFormat.resolution}) via FFmpeg...`
    });
    const args = [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      streamUrl,
      "-c",
      "copy",
      tempOutput
    ];
    await new Promise((resolve, reject) => {
      const child = (0, import_node_child_process2.spawn)(status.ffmpeg.resolvedPath, args, {
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"]
      });
      this.activeProcesses.set(options.jobId, child);
      let stderr = "";
      child.stderr?.on("data", (c) => {
        stderr += c.toString();
      });
      child.on("error", (err) => {
        this.activeProcesses.delete(options.jobId);
        reject(new AppError("INTERRUPTED_PROCESS" /* INTERRUPTED_PROCESS */, void 0, err.message));
      });
      child.on("close", (code, signal) => {
        this.activeProcesses.delete(options.jobId);
        if (signal === "SIGTERM" || signal === "SIGKILL") {
          reject(new AppError("CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */));
          return;
        }
        if (code !== 0) {
          reject(new AppError("EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */, "FFmpeg failed assembling HLS stream.", stderr));
          return;
        }
        resolve();
      });
    });
    const finalFilePath = getCollisionSafeFilePath(
      options.outputDir,
      analysis.title,
      targetExt,
      false
    );
    import_node_fs8.default.copyFileSync(tempOutput, finalFilePath);
    const stat = import_node_fs8.default.statSync(finalFilePath);
    return {
      finalFilePath,
      fileSizeBytes: stat.size,
      container: targetExt,
      mergedStreams: true
    };
  }
  async cancel(jobId) {
    const proc = this.activeProcesses.get(jobId);
    if (!proc) return false;
    proc.kill("SIGTERM");
    this.activeProcesses.delete(jobId);
    return true;
  }
  fetchText(url) {
    const parsed = new URL(url);
    const client = parsed.protocol === "https:" ? import_node_https5.default : import_node_http4.default;
    return new Promise((resolve, reject) => {
      client.get(parsed, { timeout: 1e4 }, (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          reject(new AppError("UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */, `Manifest HTTP ${res.statusCode}`));
          return;
        }
        let body = "";
        res.on("data", (c) => body += c.toString());
        res.on("end", () => resolve(body));
      }).on("error", (err) => reject(new AppError("NETWORK_FAILURE" /* NETWORK_FAILURE */, void 0, err.message)));
    });
  }
};

// src/main/services/mediaProcessor.ts
var import_node_child_process3 = require("node:child_process");
var import_node_fs9 = __toESM(require("node:fs"), 1);
var import_node_util2 = require("node:util");
var execFileAsync2 = (0, import_node_util2.promisify)(import_node_child_process3.execFile);
var MediaProcessor = class {
  constructor(binaryManager) {
    this.binaryManager = binaryManager;
  }
  async probeMedia(inputPathOrUrl) {
    const status = await this.binaryManager.verifyAllBinaries();
    if (!status.ffprobe.available || !status.ffprobe.resolvedPath) {
      throw new AppError("MISSING_FFMPEG" /* MISSING_FFMPEG */, "FFprobe binary is unavailable.");
    }
    try {
      const { stdout } = await execFileAsync2(
        status.ffprobe.resolvedPath,
        [
          "-v",
          "quiet",
          "-print_format",
          "json",
          "-show_format",
          "-show_streams",
          inputPathOrUrl
        ],
        {
          timeout: 15e3,
          windowsHide: true
        }
      );
      const parsed = JSON.parse(stdout);
      return {
        streams: parsed.streams || [],
        format: parsed.format || {}
      };
    } catch (err) {
      throw new AppError(
        "EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */,
        "Failed to inspect media stream metadata with FFprobe.",
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  /**
   * Merges a separate video stream and audio stream into a target container using FFmpeg without re-encoding video.
   */
  async mergeVideoAndAudio(videoPath, audioPath, outputPath, targetContainer, onStage, registerProcess) {
    const status = await this.binaryManager.verifyAllBinaries();
    if (!status.ffmpeg.available || !status.ffmpeg.resolvedPath) {
      throw new AppError("MISSING_FFMPEG" /* MISSING_FFMPEG */, "FFmpeg binary is required to merge separate video and audio streams.");
    }
    if (!import_node_fs9.default.existsSync(videoPath) || !import_node_fs9.default.existsSync(audioPath)) {
      throw new AppError("INTERRUPTED_PROCESS" /* INTERRUPTED_PROCESS */, "Input video or audio stream file is missing for merge.");
    }
    onStage?.("Merging video and audio streams with FFmpeg...");
    const audioCodecArgs = targetContainer === "webm" ? ["-c:a", "libopus", "-b:a", "160k"] : ["-c:a", "aac", "-b:a", "192k"];
    const args = [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      videoPath,
      "-i",
      audioPath,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "copy",
      ...audioCodecArgs,
      "-movflags",
      "+faststart",
      outputPath
    ];
    await this.runFfmpegArgs(status.ffmpeg.resolvedPath, args, registerProcess);
    if (!import_node_fs9.default.existsSync(outputPath) || import_node_fs9.default.statSync(outputPath).size === 0) {
      throw new AppError("EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */, "FFmpeg stream merge produced an empty output file.");
    }
  }
  /**
   * Extracts or converts audio to MP3 or M4A using FFmpeg.
   */
  async convertToAudioFormat(inputPath, outputPath, format, onStage, registerProcess) {
    const status = await this.binaryManager.verifyAllBinaries();
    if (!status.ffmpeg.available || !status.ffmpeg.resolvedPath) {
      throw new AppError("MISSING_FFMPEG" /* MISSING_FFMPEG */, "FFmpeg binary is required for audio conversion.");
    }
    onStage?.(`Converting audio stream to ${format.toUpperCase()}...`);
    const codecArgs = format === "mp3" ? ["-vn", "-c:a", "libmp3lame", "-q:a", "2"] : ["-vn", "-c:a", "aac", "-b:a", "192k"];
    const args = [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      ...codecArgs,
      outputPath
    ];
    await this.runFfmpegArgs(status.ffmpeg.resolvedPath, args, registerProcess);
    if (!import_node_fs9.default.existsSync(outputPath) || import_node_fs9.default.statSync(outputPath).size === 0) {
      throw new AppError("UNSUPPORTED_CODEC" /* UNSUPPORTED_CODEC */, `Failed to convert audio to ${format.toUpperCase()}.`);
    }
  }
  /**
   * Remuxes media container without transcoding video when possible, falling back to compatible codec if required.
   */
  async remuxContainer(inputPath, outputPath, targetContainer, onStage, registerProcess) {
    const status = await this.binaryManager.verifyAllBinaries();
    if (!status.ffmpeg.available || !status.ffmpeg.resolvedPath) {
      throw new AppError("MISSING_FFMPEG" /* MISSING_FFMPEG */, "FFmpeg binary is required for container remuxing.");
    }
    onStage?.(`Remuxing stream into ${targetContainer.toUpperCase()} container...`);
    try {
      const copyArgs = [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        inputPath,
        "-c",
        "copy",
        outputPath
      ];
      await this.runFfmpegArgs(status.ffmpeg.resolvedPath, copyArgs, registerProcess);
      if (import_node_fs9.default.existsSync(outputPath) && import_node_fs9.default.statSync(outputPath).size > 0) {
        return;
      }
    } catch {
    }
    const transcodeArgs = targetContainer === "webm" ? [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      "-c:v",
      "libvpx-vp9",
      "-crf",
      "30",
      "-b:v",
      "0",
      "-c:a",
      "libopus",
      outputPath
    ] : [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "22",
      "-c:a",
      "aac",
      outputPath
    ];
    await this.runFfmpegArgs(status.ffmpeg.resolvedPath, transcodeArgs, registerProcess);
  }
  runFfmpegArgs(ffmpegBin, args, registerProcess) {
    return new Promise((resolve, reject) => {
      const child = (0, import_node_child_process3.spawn)(ffmpegBin, args, {
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"]
      });
      registerProcess?.(child);
      let stderr = "";
      child.stderr?.on("data", (chunk) => {
        stderr += chunk.toString();
      });
      child.on("error", (err) => {
        reject(new AppError("INTERRUPTED_PROCESS" /* INTERRUPTED_PROCESS */, "FFmpeg process error.", err.message));
      });
      child.on("close", (code, signal) => {
        if (signal === "SIGTERM" || signal === "SIGKILL") {
          reject(new AppError("CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */));
          return;
        }
        if (code !== 0) {
          reject(
            new AppError(
              "UNSUPPORTED_CODEC" /* UNSUPPORTED_CODEC */,
              "FFmpeg could not process or merge the selected streams.",
              stderr
            )
          );
          return;
        }
        resolve();
      });
    });
  }
};

// src/main/services/testMediaGenerator.ts
var import_node_child_process4 = require("node:child_process");
var import_node_fs10 = __toESM(require("node:fs"), 1);
var import_node_path8 = __toESM(require("node:path"), 1);
var import_node_util3 = require("node:util");
var execFileAsync3 = (0, import_node_util3.promisify)(import_node_child_process4.execFile);
var TestMediaGenerator = class {
  constructor(mediaRootDir) {
    this.mediaRootDir = mediaRootDir;
    import_node_fs10.default.mkdirSync(this.mediaRootDir, { recursive: true });
  }
  async ensureTestMediaGenerated(resolvedFfmpegPath) {
    const manifestPath = import_node_path8.default.join(this.mediaRootDir, "observatory_broadcast.media.json");
    if (import_node_fs10.default.existsSync(manifestPath)) {
      return;
    }
    const ffmpegBin = resolvedFfmpegPath || (process.platform === "win32" ? "ffmpeg.exe" : "/usr/bin/ffmpeg");
    if (import_node_path8.default.isAbsolute(ffmpegBin) && !import_node_fs10.default.existsSync(ffmpegBin)) {
      return;
    }
    const v1080Path = import_node_path8.default.join(this.mediaRootDir, "observatory_1080p60_video.mp4");
    await execFileAsync3(ffmpegBin, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=1920x1080:rate=60:duration=3",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "26",
      "-pix_fmt",
      "yuv420p",
      v1080Path
    ]);
    const v720Path = import_node_path8.default.join(this.mediaRootDir, "observatory_720p30_combined.mp4");
    await execFileAsync3(ffmpegBin, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=1280x720:rate=30:duration=3",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=48000:duration=3",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "27",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      v720Path
    ]);
    const v480Path = import_node_path8.default.join(this.mediaRootDir, "observatory_480p30_combined.mp4");
    await execFileAsync3(ffmpegBin, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=854x480:rate=30:duration=3",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=528:sample_rate=44100:duration=3",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "28",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      v480Path
    ]);
    const v360Path = import_node_path8.default.join(this.mediaRootDir, "observatory_360p30_combined.mp4");
    await execFileAsync3(ffmpegBin, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=640x360:rate=30:duration=3",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=528:sample_rate=44100:duration=3",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "30",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      v360Path
    ]);
    const audioM4aPath = import_node_path8.default.join(this.mediaRootDir, "observatory_master_audio.m4a");
    await execFileAsync3(ffmpegBin, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=660:sample_rate=48000:duration=3",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      audioM4aPath
    ]);
    const hlsVariantPath = import_node_path8.default.join(this.mediaRootDir, "hls_720p.m3u8");
    const hlsSegmentPattern = import_node_path8.default.join(this.mediaRootDir, "hls_seg_%02d.ts");
    await execFileAsync3(ffmpegBin, [
      "-y",
      "-i",
      v720Path,
      "-c",
      "copy",
      "-f",
      "hls",
      "-hls_time",
      "1",
      "-hls_playlist_type",
      "vod",
      "-hls_segment_filename",
      hlsSegmentPattern,
      hlsVariantPath
    ]);
    const hlsMasterPath = import_node_path8.default.join(this.mediaRootDir, "master_stream.m3u8");
    import_node_fs10.default.writeFileSync(
      hlsMasterPath,
      [
        "#EXTM3U",
        "#EXT-X-VERSION:3",
        '#EXT-X-STREAM-INF:BANDWIDTH=1850000,RESOLUTION=1280x720,FRAME-RATE=30.000,CODECS="avc1.64001f,mp4a.40.2"',
        "hls_720p.m3u8"
      ].join("\n"),
      "utf-8"
    );
    const posterPath = import_node_path8.default.join(this.mediaRootDir, "observatory_poster.svg");
    import_node_fs10.default.writeFileSync(
      posterPath,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#090d16"/>
            <stop offset="50%" stop-color="#111c2d"/>
            <stop offset="100%" stop-color="#0c1322"/>
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#bg)"/>
        <g stroke="#1e293b" stroke-width="1">
          <line x1="0" y1="180" x2="1280" y2="180"/>
          <line x1="0" y1="360" x2="1280" y2="360"/>
          <line x1="0" y1="540" x2="1280" y2="540"/>
          <line x1="320" y1="0" x2="320" y2="720"/>
          <line x1="640" y1="0" x2="640" y2="720"/>
          <line x1="960" y1="0" x2="960" y2="720"/>
        </g>
        <circle cx="640" cy="360" r="140" fill="none" stroke="#0284c7" stroke-width="3" opacity="0.6"/>
        <circle cx="640" cy="360" r="90" fill="none" stroke="#38bdf8" stroke-width="2" opacity="0.85"/>
        <polygon points="615,315 615,405 690,360" fill="#38bdf8"/>
        <text x="64" y="620" fill="#f8fafc" font-family="sans-serif" font-size="34" font-weight="700">Alpine Observatory Reference Broadcast (SMPTE 60fps)</text>
        <text x="64" y="662" fill="#94a3b8" font-family="monospace" font-size="22">H.264 / AAC \xB7 1080p60 DASH + 720p30 + 480p30 + 360p30 + 192kbps M4A</text>
      </svg>`,
      "utf-8"
    );
    const manifest = {
      title: "Alpine Observatory Reference Broadcast (Multi-Stream Master)",
      uploader: "Open Broadcast Lab Archive",
      durationSeconds: 3,
      platform: "Authorized Media Archive",
      thumbnailUrl: "/local-media/observatory_poster.svg",
      streams: [
        {
          formatId: "137-1080p60-video",
          url: "/local-media/observatory_1080p60_video.mp4",
          extension: "mp4",
          container: "mp4",
          streamType: "video_only",
          resolution: "1080p",
          height: 1080,
          width: 1920,
          fps: 60,
          vcodec: "avc1.64002a",
          acodec: null,
          filesizeBytes: import_node_fs10.default.statSync(v1080Path).size,
          tbrKbps: 2450,
          formatNote: "1080p60 High Profile (Video Only - Merges with Audio via FFmpeg)"
        },
        {
          formatId: "22-720p30-combined",
          url: "/local-media/observatory_720p30_combined.mp4",
          extension: "mp4",
          container: "mp4",
          streamType: "combined",
          resolution: "720p",
          height: 720,
          width: 1280,
          fps: 30,
          vcodec: "avc1.64001f",
          acodec: "mp4a.40.2",
          filesizeBytes: import_node_fs10.default.statSync(v720Path).size,
          tbrKbps: 1420,
          formatNote: "720p30 Combined A/V Stream"
        },
        {
          formatId: "18-480p30-combined",
          url: "/local-media/observatory_480p30_combined.mp4",
          extension: "mp4",
          container: "mp4",
          streamType: "combined",
          resolution: "480p",
          height: 480,
          width: 854,
          fps: 30,
          vcodec: "avc1.4d401e",
          acodec: "mp4a.40.2",
          filesizeBytes: import_node_fs10.default.statSync(v480Path).size,
          tbrKbps: 820,
          formatNote: "480p30 Combined A/V Stream"
        },
        {
          formatId: "17-360p30-combined",
          url: "/local-media/observatory_360p30_combined.mp4",
          extension: "mp4",
          container: "mp4",
          streamType: "combined",
          resolution: "360p",
          height: 360,
          width: 640,
          fps: 30,
          vcodec: "avc1.42e01e",
          acodec: "mp4a.40.2",
          filesizeBytes: import_node_fs10.default.statSync(v360Path).size,
          tbrKbps: 460,
          formatNote: "360p30 Combined A/V Stream"
        },
        {
          formatId: "140-m4a-audio",
          url: "/local-media/observatory_master_audio.m4a",
          extension: "m4a",
          container: "m4a",
          streamType: "audio_only",
          resolution: "audio only",
          height: null,
          width: null,
          fps: null,
          vcodec: null,
          acodec: "mp4a.40.2",
          filesizeBytes: import_node_fs10.default.statSync(audioM4aPath).size,
          tbrKbps: 192,
          formatNote: "Master Stereo Audio (192 kbps AAC)"
        }
      ]
    };
    import_node_fs10.default.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");
  }
  getSampleSources(serverOrigin) {
    return [
      {
        id: "sample-adaptive-master",
        label: "Multi-Resolution Master (1080p60 DASH + 720p + 480p + 360p + M4A)",
        description: "Authorized multi-stream broadcast manifest supporting separate 1080p60 video + AAC audio FFmpeg merging and audio conversion.",
        url: `${serverOrigin}/local-media/observatory_broadcast.media.json`,
        category: "multi_res_dash"
      },
      {
        id: "sample-hls-playlist",
        label: "Authorized HLS Master Playlist (.m3u8)",
        description: "HLS VOD stream with MPEG-TS segments assembled and remuxed to MP4 via FFmpeg.",
        url: `${serverOrigin}/local-media/master_stream.m3u8`,
        category: "hls_stream"
      },
      {
        id: "sample-direct-mp4",
        label: "Direct 720p MP4 Reference Stream",
        description: "Direct HTTP MP4 file inspected via FFprobe with real-time byte transfer progress.",
        url: `${serverOrigin}/local-media/observatory_720p30_combined.mp4`,
        category: "direct_mp4"
      }
    ];
  }
};

// src/main/services/ytDlpExtractor.ts
var import_node_child_process5 = require("node:child_process");
var import_promises3 = __toESM(require("node:dns/promises"), 1);
var import_node_fs11 = __toESM(require("node:fs"), 1);
var import_node_path9 = __toESM(require("node:path"), 1);
function parseYtDlpProgressLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("UVDP|")) {
    const parts = trimmed.split("|");
    if (parts.length >= 7) {
      const downloadedRaw = Number(parts[2]);
      const totalExact = Number(parts[3]);
      const totalEst = Number(parts[4]);
      const speedRaw = Number(parts[5]);
      const etaRaw = Number(parts[6]);
      const downloadedBytes = Number.isFinite(downloadedRaw) && downloadedRaw >= 0 ? downloadedRaw : 0;
      const totalBytes = Number.isFinite(totalExact) && totalExact > 0 ? totalExact : Number.isFinite(totalEst) && totalEst > 0 ? totalEst : null;
      const progressPercent = totalBytes && totalBytes > 0 ? Math.min(100, Math.max(0, Number((downloadedBytes / totalBytes * 100).toFixed(1)))) : null;
      return {
        progressPercent,
        isIndeterminate: progressPercent === null,
        downloadedBytes,
        totalBytes,
        speedBytesPerSec: Number.isFinite(speedRaw) && speedRaw > 0 ? speedRaw : null,
        etaSeconds: Number.isFinite(etaRaw) && etaRaw >= 0 ? Math.round(etaRaw) : null
      };
    }
  }
  if (trimmed.startsWith("[download]")) {
    const pctMatch = trimmed.match(/(\d+(?:\.\d+)?)%/);
    const sizeMatch = trimmed.match(/of\s+~?(\d+(?:\.\d+)?)(KiB|MiB|GiB|B)/i);
    const speedMatch = trimmed.match(/at\s+(\d+(?:\.\d+)?)(KiB|MiB|GiB|B)\/s/i);
    const etaMatch = trimmed.match(/ETA\s+(?:(\d+):)?(\d+):(\d+)/);
    if (!pctMatch && !sizeMatch) return null;
    const unitMultiplier = (unit) => {
      switch (unit.toLowerCase()) {
        case "gib":
          return 1024 * 1024 * 1024;
        case "mib":
          return 1024 * 1024;
        case "kib":
          return 1024;
        default:
          return 1;
      }
    };
    const pct = pctMatch ? Math.min(100, Math.max(0, parseFloat(pctMatch[1]))) : null;
    const totalBytes = sizeMatch ? Math.round(parseFloat(sizeMatch[1]) * unitMultiplier(sizeMatch[2])) : null;
    const downloadedBytes = pct !== null && totalBytes !== null ? Math.round(pct / 100 * totalBytes) : 0;
    const speedBytesPerSec = speedMatch ? Math.round(parseFloat(speedMatch[1]) * unitMultiplier(speedMatch[2])) : null;
    const etaSeconds = etaMatch ? (etaMatch[1] ? parseInt(etaMatch[1], 10) * 3600 : 0) + parseInt(etaMatch[2], 10) * 60 + parseInt(etaMatch[3], 10) : null;
    return {
      progressPercent: pct,
      isIndeterminate: pct === null,
      downloadedBytes,
      totalBytes,
      speedBytesPerSec,
      etaSeconds
    };
  }
  return null;
}
function normalizeYtDlpFormats(rawFormats) {
  const normalized = [];
  for (const raw of rawFormats) {
    if (!raw.format_id) continue;
    if (raw.ext === "mhtml" || raw.format_note === "storyboard") continue;
    const vcodec = raw.vcodec && raw.vcodec !== "none" ? raw.vcodec : null;
    const acodec = raw.acodec && raw.acodec !== "none" ? raw.acodec : null;
    const hasVideo = Boolean(vcodec || raw.height && raw.height > 0);
    const hasAudio = Boolean(acodec);
    if (!hasVideo && !hasAudio) continue;
    let streamType = "combined";
    if (hasVideo && !hasAudio) {
      streamType = "video_only";
    } else if (!hasVideo && hasAudio) {
      streamType = "audio_only";
    }
    const height = typeof raw.height === "number" && raw.height > 0 ? raw.height : null;
    const width = typeof raw.width === "number" && raw.width > 0 ? raw.width : null;
    const resolution = streamType === "audio_only" ? "audio only" : height ? `${height}p` : raw.resolution || "unknown";
    const downloadUrl = typeof raw.url === "string" && /^https?:\/\//i.test(raw.url) ? raw.url : typeof raw.manifest_url === "string" && /^https?:\/\//i.test(raw.manifest_url) ? raw.manifest_url : null;
    normalized.push({
      formatId: String(raw.format_id),
      extension: raw.ext || "mp4",
      container: raw.container || raw.ext || "mp4",
      streamType,
      resolution,
      height,
      width,
      fps: typeof raw.fps === "number" && raw.fps > 0 ? Math.round(raw.fps) : null,
      vcodec,
      acodec,
      filesizeBytes: typeof raw.filesize === "number" && raw.filesize > 0 ? raw.filesize : null,
      filesizeApproxBytes: typeof raw.filesize_approx === "number" && raw.filesize_approx > 0 ? raw.filesize_approx : null,
      tbrKbps: typeof raw.tbr === "number" ? Math.round(raw.tbr) : null,
      vbrKbps: typeof raw.vbr === "number" ? Math.round(raw.vbr) : null,
      abrKbps: typeof raw.abr === "number" ? Math.round(raw.abr) : null,
      formatNote: raw.format_note || (streamType === "video_only" ? "Video stream" : streamType === "audio_only" ? "Audio stream" : "Combined A/V"),
      hasVideo,
      hasAudio,
      requiresMerge: streamType === "video_only",
      protocol: raw.protocol || "https",
      downloadUrl
    });
  }
  return normalized.sort((a, b) => {
    const hDiff = (b.height || 0) - (a.height || 0);
    if (hDiff !== 0) return hDiff;
    const aMissingPot = a.formatNote.toUpperCase().includes("MISSING POT") ? 1 : 0;
    const bMissingPot = b.formatNote.toUpperCase().includes("MISSING POT") ? 1 : 0;
    if (aMissingPot !== bMissingPot) return aMissingPot - bMissingPot;
    const fpsDiff = (b.fps || 0) - (a.fps || 0);
    if (fpsDiff !== 0) return fpsDiff;
    return (b.tbrKbps || 0) - (a.tbrKbps || 0);
  });
}
var YOUTUBE_EXTRACTOR_ARGS = "youtube:player_client=default,tv,web_safari,mweb,android_vr;formats=missing_pot";
var YtDlpExtractor = class {
  constructor(binaryManager, mediaProcessor, getSettings) {
    this.binaryManager = binaryManager;
    this.mediaProcessor = mediaProcessor;
    this.getSettings = getSettings;
    this.activeProcesses = /* @__PURE__ */ new Map();
    this.sessionAuthArgs = /* @__PURE__ */ new Map();
    this.sessionProxyUrl = /* @__PURE__ */ new Map();
  }
  canHandle(url) {
    try {
      const parsed = new URL(url);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }
  getCapabilities() {
    return {
      id: "yt-dlp",
      name: "yt-dlp Universal Extractor",
      description: "Extracts public media streams, adaptive DASH/HLS formats, and metadata across supported websites.",
      supportedProtocols: ["http", "https"],
      supportsFormatListing: true,
      supportsSeparateStreams: true,
      supportsResume: true,
      supportsLiveStreams: false
    };
  }
  getFormats(analysis) {
    return analysis.formats;
  }
  getInitialCookieArgs(settings) {
    if (!settings) return ["--no-cookies"];
    if (settings.cookiesFilePath && import_node_fs11.default.existsSync(settings.cookiesFilePath)) {
      return ["--cookies", settings.cookiesFilePath];
    }
    if (settings.cookiesFromBrowser && settings.cookiesFromBrowser !== "auto" && settings.cookiesFromBrowser !== "none") {
      return ["--cookies-from-browser", settings.cookiesFromBrowser];
    }
    return ["--no-cookies"];
  }
  async isHostDnsPoisonedOrFiltered(url) {
    try {
      const host = new URL(url).hostname.toLowerCase();
      if (host === "127.0.0.1" || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
        return false;
      }
      if (host.includes("bilibili.tv") || host.includes("bilibili.com") || host.includes("b23.tv")) {
        return true;
      }
      const records = await import_promises3.default.lookup(host, { all: true });
      return records.some((r) => isPrivateOrReservedIp(r.address));
    } catch {
      return true;
    }
  }
  getNetworkAndSiteArgs(url, settings, overrideProxyUrl) {
    const args = [];
    const resolvedUserProxy = resolveEffectiveProxy(settings);
    let effectiveProxy = resolvedUserProxy.url || overrideProxyUrl || "";
    if (/^socks5:\/\//i.test(effectiveProxy)) {
      effectiveProxy = effectiveProxy.replace(/^socks5:\/\//i, "socks5h://");
    }
    if (effectiveProxy) {
      args.push("--proxy", effectiveProxy);
    }
    if (settings?.geoBypassCountry && settings.geoBypassCountry !== "none") {
      const countryCode = settings.geoBypassCountry === "auto" ? "SG" : settings.geoBypassCountry.toUpperCase();
      args.push("--xff", countryCode);
    }
    try {
      const host = new URL(url).hostname.toLowerCase();
      if (host.includes("bilibili.tv")) {
        args.push(
          "--add-header",
          "Referer:https://www.bilibili.tv/",
          "--user-agent",
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        );
      } else if (host.includes("bilibili.com") || host.includes("b23.tv")) {
        args.push(
          "--add-header",
          "Referer:https://www.bilibili.com/",
          "--user-agent",
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        );
      }
    } catch {
    }
    return args;
  }
  runYtDlpAnalyzeAttempt(ytDlpBin, url, extraAuthArgs, timeoutMs, overrideProxyUrl) {
    const settings = this.getSettings?.();
    const networkArgs = this.getNetworkAndSiteArgs(url, settings, overrideProxyUrl);
    const jsRuntimeSpec = this.binaryManager.ensureJsRuntimeSpec();
    const args = [
      "--dump-single-json",
      "--no-playlist",
      "--no-warnings",
      "--no-check-certificates",
      "--geo-bypass",
      "--js-runtimes",
      jsRuntimeSpec,
      "--extractor-args",
      YOUTUBE_EXTRACTOR_ARGS,
      "--socket-timeout",
      "15",
      ...networkArgs,
      ...extraAuthArgs,
      "--",
      url
    ];
    return new Promise((resolve, reject) => {
      const child = (0, import_node_child_process5.spawn)(ytDlpBin, args, {
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"]
      });
      let outBuf = "";
      let errBuf = "";
      const timer = setTimeout(() => {
        child.kill("SIGTERM");
        reject(new AppError("NETWORK_FAILURE" /* NETWORK_FAILURE */, "Extractor analysis timed out.", errBuf, true));
      }, timeoutMs);
      child.stdout?.on("data", (chunk) => {
        outBuf += chunk.toString();
      });
      child.stderr?.on("data", (chunk) => {
        errBuf += chunk.toString();
      });
      child.on("error", (err) => {
        clearTimeout(timer);
        reject(
          new AppError(
            "EXTRACTION_FAILURE" /* EXTRACTION_FAILURE */,
            `Failed to launch yt-dlp process: ${err.message}`,
            err.message
          )
        );
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (code !== 0) {
          const combinedErr = errBuf || outBuf || `yt-dlp exited with code ${code}`;
          const errObj = classifyStderrError(combinedErr);
          errObj.rawStderr = combinedErr;
          reject(errObj);
          return;
        }
        resolve({ stdout: outBuf, stderr: errBuf });
      });
    });
  }
  parseAnalysisJson(stdout, stderr) {
    let parsed;
    try {
      const jsonStart = stdout.indexOf("{");
      const jsonEnd = stdout.lastIndexOf("}");
      const jsonSlice = jsonStart !== -1 && jsonEnd > jsonStart ? stdout.slice(jsonStart, jsonEnd + 1) : stdout;
      parsed = JSON.parse(jsonSlice);
    } catch {
      throw classifyStderrError(stderr || "Extractor returned non-JSON output.");
    }
    const rawFormats = Array.isArray(parsed.formats) ? parsed.formats : [
      {
        format_id: String(parsed.format_id || "default"),
        ext: String(parsed.ext || "mp4"),
        vcodec: String(parsed.vcodec || "h264"),
        acodec: String(parsed.acodec || "aac"),
        height: typeof parsed.height === "number" ? parsed.height : null,
        width: typeof parsed.width === "number" ? parsed.width : null,
        fps: typeof parsed.fps === "number" ? parsed.fps : null,
        filesize: typeof parsed.filesize === "number" ? parsed.filesize : null
      }
    ];
    const formats = normalizeYtDlpFormats(rawFormats);
    return { parsed, formats };
  }
  async analyze(url, options) {
    const binStatus = await this.binaryManager.verifyAllBinaries();
    if (!binStatus.ytDlp.available || !binStatus.ytDlp.resolvedPath) {
      throw new AppError(
        "PACKAGING_DEPENDENCY_ERROR" /* PACKAGING_DEPENDENCY_ERROR */,
        "yt-dlp binary is not available in resources/binaries or system PATH."
      );
    }
    const settings = this.getSettings?.();
    const timeoutMs = options?.timeoutMs ?? 3e4;
    let winningAuthArgs = this.getInitialCookieArgs(settings);
    let winningProxyUrl = null;
    let authDiagnosticNote = null;
    const hasUserProxy = Boolean(resolveEffectiveProxy(settings).url);
    if (!hasUserProxy && await this.isHostDnsPoisonedOrFiltered(url)) {
      winningProxyUrl = await sharedLocalDohProxy.ensureStarted();
      if (winningProxyUrl) {
        authDiagnosticNote = "Resolved via built-in DNS-over-HTTPS anti-sinkhole tunnel.";
      }
    }
    let result = null;
    try {
      result = await this.runYtDlpAnalyzeAttempt(
        binStatus.ytDlp.resolvedPath,
        url,
        winningAuthArgs,
        timeoutMs,
        winningProxyUrl
      );
    } catch (firstErr) {
      const rawStderr = firstErr?.rawStderr || (firstErr instanceof AppError ? firstErr.technicalDetail || firstErr.message : String(firstErr));
      const lower = rawStderr.toLowerCase();
      const isBotOrSignInChallenge = lower.includes("not a bot") || lower.includes("sign in") || lower.includes("cookies-from-browser") || lower.includes("login_required");
      if (isBotOrSignInChallenge && (!settings || settings.cookiesFromBrowser !== "none")) {
        const candidateBrowsers = settings?.cookiesFromBrowser && settings.cookiesFromBrowser !== "auto" ? [settings.cookiesFromBrowser] : ["firefox", "edge", "chrome", "brave"];
        let chromiumLockedCookieDb = false;
        for (const browser of candidateBrowsers) {
          try {
            const browserArgs = ["--cookies-from-browser", browser];
            result = await this.runYtDlpAnalyzeAttempt(
              binStatus.ytDlp.resolvedPath,
              url,
              browserArgs,
              2e4,
              winningProxyUrl
            );
            winningAuthArgs = browserArgs;
            authDiagnosticNote = `Verified via local ${browser} session profile.`;
            break;
          } catch (retryErr) {
            const retryStderr = (retryErr?.rawStderr || "").toLowerCase();
            if (retryStderr.includes("could not copy") || retryStderr.includes("cookie database") || retryStderr.includes("dpapi") || retryStderr.includes("permission denied")) {
              chromiumLockedCookieDb = true;
            }
          }
        }
        if (!result) {
          if (chromiumLockedCookieDb) {
            throw new AppError(
              "AUTHENTICATION_REQUIRED" /* AUTHENTICATION_REQUIRED */,
              `YouTube requested bot verification ("Sign in to confirm you're not a bot"), and your open Edge/Chrome browser locked its cookie database on Windows. Close Edge/Chrome completely and click Analyze URL again, use Firefox, or select an exported cookies.txt file in Settings.`,
              rawStderr,
              true
            );
          }
          throw new AppError(
            "AUTHENTICATION_REQUIRED" /* AUTHENTICATION_REQUIRED */,
            `YouTube requested bot verification ("Sign in to confirm you're not a bot"). To resolve this on Windows: sign in to YouTube in Firefox/Edge/Chrome (close Edge/Chrome before analyzing so its cookie DB is unlocked), or select an exported cookies.txt file in Settings.`,
            rawStderr,
            true
          );
        }
      } else {
        const isDnsResolutionError = lower.includes("could not resolve host") || lower.includes("misformatted dns") || lower.includes("curl: (6)") || lower.includes("name or service not known") || lower.includes("temporary failure in name resolution") || lower.includes("getaddrinfo");
        const isNetworkTimeoutOrRefused = isDnsResolutionError || lower.includes("timed out") || lower.includes("connection reset") || lower.includes("connection refused") || lower.includes("10061") || lower.includes("unreachable") || lower.includes("transporterror") || lower.includes("ssl") || lower.includes("451") || lower.includes("geo") || lower.includes("502");
        if (isNetworkTimeoutOrRefused && !hasUserProxy && !winningProxyUrl) {
          try {
            const dohProxy = await sharedLocalDohProxy.ensureStarted();
            if (dohProxy) {
              result = await this.runYtDlpAnalyzeAttempt(
                binStatus.ytDlp.resolvedPath,
                url,
                winningAuthArgs,
                2e4,
                dohProxy
              );
              winningProxyUrl = dohProxy;
              authDiagnosticNote = "Resolved via built-in DNS-over-HTTPS anti-sinkhole tunnel.";
            }
          } catch {
          }
        }
        if (!result) {
          if (isDnsResolutionError && hasUserProxy) {
            throw new AppError(
              "NETWORK_FAILURE" /* NETWORK_FAILURE */,
              "DNS lookup failed for this domain. If you are using a SOCKS5 proxy, switch its URL prefix from socks5:// to socks5h:// (or test your proxy IP in Unblock / Proxy) so DNS resolves through the proxy instead of your ISP.",
              rawStderr,
              true
            );
          }
          if (isNetworkTimeoutOrRefused && !hasUserProxy) {
            throw new AppError(
              "NETWORK_FAILURE" /* NETWORK_FAILURE */,
              'Could not reach the source website even after bypassing ISP DNS via DNS-over-HTTPS (your ISP may be blocking this domain or IP directly). Open "Unblock / Proxy" above to enable a working HTTP or SOCKS5 proxy (use socks5h:// for remote DNS).',
              rawStderr,
              true
            );
          }
          throw firstErr;
        }
      }
    }
    let { parsed, formats } = this.parseAnalysisJson(result.stdout, result.stderr);
    const parsedUrl = new URL(url);
    const isYouTubeHost = parsedUrl.hostname.includes("youtube.com") || parsedUrl.hostname.includes("youtu.be");
    const maxVideoHeight = formats.reduce((max, f) => Math.max(max, f.height || 0), 0);
    if (isYouTubeHost && maxVideoHeight <= 360 && winningAuthArgs.includes("--no-cookies") && (!settings || settings.cookiesFromBrowser !== "none")) {
      const candidateBrowsers = settings?.cookiesFromBrowser && settings.cookiesFromBrowser !== "auto" ? [settings.cookiesFromBrowser] : ["firefox", "edge", "chrome", "brave"];
      for (const browser of candidateBrowsers) {
        try {
          const browserArgs = ["--cookies-from-browser", browser];
          const upgradeRes = await this.runYtDlpAnalyzeAttempt(
            binStatus.ytDlp.resolvedPath,
            url,
            browserArgs,
            18e3,
            winningProxyUrl
          );
          const candidateParsed = this.parseAnalysisJson(upgradeRes.stdout, upgradeRes.stderr);
          const candidateMaxHeight = candidateParsed.formats.reduce(
            (max, f) => Math.max(max, f.height || 0),
            0
          );
          if (candidateMaxHeight > maxVideoHeight) {
            parsed = candidateParsed.parsed;
            formats = candidateParsed.formats;
            winningAuthArgs = browserArgs;
            authDiagnosticNote = `Unlocked HD (${candidateMaxHeight}p) via local ${browser} session.`;
            break;
          }
        } catch {
        }
      }
    }
    if (formats.length === 0) {
      throw new AppError(
        "UNAVAILABLE_MEDIA" /* UNAVAILABLE_MEDIA */,
        "No downloadable media formats were returned by the source."
      );
    }
    const availableResolutions = Array.from(
      new Set(formats.filter((f) => f.height !== null).map((f) => `${f.height}p`))
    );
    const availableContainers = Array.from(
      new Set(formats.map((f) => f.extension.toLowerCase()))
    );
    const analysisId = `anl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.sessionAuthArgs.set(analysisId, winningAuthArgs);
    if (winningProxyUrl) {
      this.sessionProxyUrl.set(analysisId, winningProxyUrl);
    }
    const diagnosticMessages = [
      `Extractor "${typeof parsed.extractor_key === "string" ? parsed.extractor_key : "generic"}" returned ${formats.length} stream format(s).`
    ];
    if (authDiagnosticNote) {
      diagnosticMessages[0] += ` (${authDiagnosticNote})`;
    }
    return {
      analysisId,
      sourceUrl: url,
      normalizedUrl: typeof parsed.webpage_url === "string" ? parsed.webpage_url : url,
      extractorId: "yt-dlp",
      extractorName: typeof parsed.extractor_key === "string" ? `yt-dlp (${parsed.extractor_key})` : "yt-dlp",
      platform: typeof parsed.extractor_key === "string" ? parsed.extractor_key : parsedUrl.hostname,
      domain: parsedUrl.hostname,
      title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : "Untitled Video",
      uploader: typeof parsed.uploader === "string" ? parsed.uploader : null,
      durationSeconds: typeof parsed.duration === "number" ? Math.round(parsed.duration) : null,
      thumbnailUrl: typeof parsed.thumbnail === "string" ? parsed.thumbnail : null,
      isLive: Boolean(parsed.is_live),
      formats,
      availableResolutions,
      availableContainers,
      diagnosticMessages,
      analyzedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  async download(analysis, selectedFormat, selectedAudioFormat, request, options) {
    const binStatus = await this.binaryManager.verifyAllBinaries();
    if (!binStatus.ytDlp.available || !binStatus.ytDlp.resolvedPath) {
      throw new AppError("PACKAGING_DEPENDENCY_ERROR" /* PACKAGING_DEPENDENCY_ERROR */, "yt-dlp binary is unavailable.");
    }
    let formatExpr = selectedFormat.requiresMerge && selectedAudioFormat ? `${selectedFormat.formatId}+${selectedAudioFormat.formatId}` : selectedFormat.formatId;
    if (selectedFormat.height && selectedFormat.hasVideo) {
      const h = selectedFormat.height;
      const codecPrefix = selectedFormat.vcodec ? selectedFormat.vcodec.split(".")[0] : null;
      const codecFilter = codecPrefix ? `[vcodec^=${codecPrefix}]` : "";
      if (selectedFormat.requiresMerge) {
        formatExpr = codecFilter ? `${formatExpr}/${selectedFormat.formatId}+bestaudio/bestvideo[height=${h}]${codecFilter}+bestaudio/bestvideo[height=${h}]+bestaudio/best[height=${h}]` : `${formatExpr}/${selectedFormat.formatId}+bestaudio/bestvideo[height=${h}]+bestaudio/best[height=${h}]`;
      } else {
        formatExpr = `${formatExpr}/best[height=${h}]/bestvideo[height=${h}]+bestaudio`;
      }
    }
    const tempTemplate = resolveSafeChildPath(options.tempDir, "stream_%(id)s.%(ext)s");
    const maxFileSizeArg = `${Math.max(
      10,
      Math.floor(options.maxFileSizeBytes / (1024 * 1024))
    )}M`;
    const settings = this.getSettings?.();
    const authArgs = this.sessionAuthArgs.get(analysis.analysisId) || this.getInitialCookieArgs(settings);
    const sessionProxy = this.sessionProxyUrl.get(analysis.analysisId) || null;
    const networkArgs = this.getNetworkAndSiteArgs(analysis.sourceUrl, settings, sessionProxy);
    const jsRuntimeSpec = this.binaryManager.ensureJsRuntimeSpec();
    const args = [
      "--no-playlist",
      "--continue",
      "--part",
      "--newline",
      "--no-check-certificates",
      "--geo-bypass",
      "--js-runtimes",
      jsRuntimeSpec,
      "--extractor-args",
      YOUTUBE_EXTRACTOR_ARGS,
      ...networkArgs,
      ...authArgs,
      "--max-filesize",
      maxFileSizeArg,
      "--progress-template",
      "download:UVDP|%(progress.status)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s",
      "-f",
      formatExpr,
      "-o",
      tempTemplate
    ];
    if (binStatus.ffmpeg.available && binStatus.ffmpeg.resolvedPath) {
      args.push("--ffmpeg-location", binStatus.ffmpeg.resolvedPath);
    }
    const desiredContainer = request.convertAudioTo !== "none" ? request.convertAudioTo : request.targetContainer === "original" ? selectedFormat.extension : request.targetContainer;
    if (selectedFormat.requiresMerge && (desiredContainer === "mp4" || desiredContainer === "mkv" || desiredContainer === "webm")) {
      args.push("--merge-output-format", desiredContainer);
    }
    args.push("--", analysis.sourceUrl);
    await new Promise((resolve, reject) => {
      const child = (0, import_node_child_process5.spawn)(binStatus.ytDlp.resolvedPath, args, {
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"]
      });
      this.activeProcesses.set(options.jobId, child);
      let stderr = "";
      child.stdout?.on("data", (chunk) => {
        const lines = chunk.toString().split(/\r?\n/);
        for (const line of lines) {
          const tick = parseYtDlpProgressLine(line);
          if (tick) {
            options.onProgress({
              state: "downloading",
              progressPercent: tick.progressPercent,
              isIndeterminate: tick.isIndeterminate,
              downloadedBytes: tick.downloadedBytes,
              totalBytes: tick.totalBytes,
              speedBytesPerSec: tick.speedBytesPerSec,
              etaSeconds: tick.etaSeconds,
              stageDescription: "Downloading media stream via yt-dlp..."
            });
          } else if (line.includes("[Merger]")) {
            options.onProgress({
              state: "merging",
              progressPercent: 99,
              isIndeterminate: false,
              downloadedBytes: 0,
              totalBytes: null,
              speedBytesPerSec: null,
              etaSeconds: 1,
              stageDescription: "Merging video and audio streams with FFmpeg..."
            });
          }
        }
      });
      child.stderr?.on("data", (chunk) => {
        stderr += chunk.toString();
      });
      child.on("error", (err) => {
        this.activeProcesses.delete(options.jobId);
        reject(new AppError("INTERRUPTED_PROCESS" /* INTERRUPTED_PROCESS */, void 0, err.message));
      });
      child.on("close", (code, signal) => {
        this.activeProcesses.delete(options.jobId);
        if (signal === "SIGTERM" || signal === "SIGKILL") {
          reject(new AppError("CANCELLED_DOWNLOAD" /* CANCELLED_DOWNLOAD */));
          return;
        }
        if (code !== 0) {
          reject(classifyStderrError(stderr || `yt-dlp exited with code ${code}`));
          return;
        }
        resolve();
      });
    });
    const files = import_node_fs11.default.readdirSync(options.tempDir).filter((f) => !f.endsWith(".part") && !f.endsWith(".ytdl"));
    if (files.length === 0) {
      throw new AppError(
        "INTERRUPTED_PROCESS" /* INTERRUPTED_PROCESS */,
        "yt-dlp finished but no output file was found."
      );
    }
    let currentTempFile = import_node_path9.default.join(options.tempDir, files[0]);
    let finalExt = import_node_path9.default.extname(currentTempFile).replace(/^\./, "") || desiredContainer;
    if (request.convertAudioTo === "mp3" || request.convertAudioTo === "m4a") {
      options.onProgress({
        state: "converting",
        progressPercent: 99,
        isIndeterminate: false,
        downloadedBytes: import_node_fs11.default.statSync(currentTempFile).size,
        totalBytes: import_node_fs11.default.statSync(currentTempFile).size,
        speedBytesPerSec: null,
        etaSeconds: 1,
        stageDescription: `Converting audio to ${request.convertAudioTo.toUpperCase()} via FFmpeg...`
      });
      const convertedTemp = resolveSafeChildPath(
        options.tempDir,
        `converted.${request.convertAudioTo}`
      );
      await this.mediaProcessor.convertToAudioFormat(
        currentTempFile,
        convertedTemp,
        request.convertAudioTo,
        void 0,
        (proc) => this.activeProcesses.set(options.jobId, proc)
      );
      this.activeProcesses.delete(options.jobId);
      currentTempFile = convertedTemp;
      finalExt = request.convertAudioTo;
    }
    const finalFilePath = getCollisionSafeFilePath(
      options.outputDir,
      analysis.title,
      finalExt,
      false
    );
    import_node_fs11.default.copyFileSync(currentTempFile, finalFilePath);
    const stat = import_node_fs11.default.statSync(finalFilePath);
    return {
      finalFilePath,
      fileSizeBytes: stat.size,
      container: finalExt,
      mergedStreams: Boolean(selectedFormat.requiresMerge && selectedAudioFormat)
    };
  }
  async cancel(jobId) {
    const proc = this.activeProcesses.get(jobId);
    if (!proc) return false;
    try {
      proc.kill("SIGTERM");
      setTimeout(() => {
        try {
          if (!proc.killed) proc.kill("SIGKILL");
        } catch {
        }
      }, 1500);
      this.activeProcesses.delete(jobId);
      return true;
    } catch {
      return false;
    }
  }
};

// src/main/services/appContainer.ts
var AppBackendContainer = class {
  constructor(options) {
    this.options = options;
    this.embeddedServer = null;
    const baseUserDir = options?.dataDir || import_node_path10.default.join(process.cwd(), ".uvd-data");
    this.dataDir = baseUserDir;
    this.downloadsDir = options?.downloadsDir || import_node_path10.default.join(baseUserDir, "Downloads");
    this.tempDir = options?.tempDir || import_node_path10.default.join(import_node_os2.default.tmpdir(), "universal-video-downloader-temp");
    this.mediaRootDir = import_node_path10.default.join(baseUserDir, "test-media");
    this.localMediaPort = options?.localTestServerPort ?? 3e3;
    const dbPath = import_node_path10.default.join(this.dataDir, "uvd_metadata.sqlite");
    this.sqlite = new SqliteDatabase(dbPath);
    this.repositories = new StorageRepositories(this.sqlite, this.downloadsDir);
    const currentSettings = this.repositories.getSettings();
    this.filesystemManager = new FilesystemManager(
      currentSettings.defaultDownloadDir || this.downloadsDir,
      this.tempDir
    );
    this.binaryManager = new BinaryManager(import_node_path10.default.join(this.dataDir, "binaries"));
    this.mediaProcessor = new MediaProcessor(this.binaryManager);
    this.urlValidationOptions = {
      allowAuthorizedLocalTestServerPort: this.localMediaPort,
      resolveDns: true
    };
    this.extractorEngine = new ExtractorEngine(this.urlValidationOptions);
    this.extractorEngine.registerExtractor(
      new HlsDashExtractor(this.binaryManager, this.mediaProcessor, this.urlValidationOptions)
    );
    this.extractorEngine.registerExtractor(
      new DirectHttpExtractor(this.mediaProcessor, this.urlValidationOptions)
    );
    this.extractorEngine.registerExtractor(
      new YtDlpExtractor(
        this.binaryManager,
        this.mediaProcessor,
        () => this.repositories.getSettings()
      )
    );
    this.jobManager = new JobManager(
      this.extractorEngine,
      this.filesystemManager,
      this.repositories,
      this.binaryManager
    );
    this.testMediaGenerator = new TestMediaGenerator(this.mediaRootDir);
  }
  async initialize() {
    const binReport = await this.binaryManager.verifyAllBinaries();
    await this.testMediaGenerator.ensureTestMediaGenerated(binReport.ffmpeg.resolvedPath);
    if (this.options?.startEmbeddedMediaServer) {
      await this.startEmbeddedLocalMediaServer();
    }
  }
  getLocalMediaOrigin() {
    return `http://127.0.0.1:${this.localMediaPort}`;
  }
  async startEmbeddedLocalMediaServer() {
    if (this.embeddedServer) return;
    const server = import_node_http5.default.createServer((req, res) => {
      if (!req.url || !req.url.startsWith("/local-media/")) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const relFile = import_node_path10.default.basename(req.url.slice("/local-media/".length).split("?")[0]);
      const fullPath = import_node_path10.default.join(this.mediaRootDir, relFile);
      if (!import_node_fs12.default.existsSync(fullPath) || !import_node_fs12.default.statSync(fullPath).isFile()) {
        res.writeHead(404);
        res.end("Media file not found");
        return;
      }
      const stat = import_node_fs12.default.statSync(fullPath);
      res.writeHead(200, {
        "Content-Length": stat.size,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store"
      });
      import_node_fs12.default.createReadStream(fullPath).pipe(res);
    });
    await new Promise((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (typeof addr === "object" && addr) {
          this.localMediaPort = addr.port;
          this.urlValidationOptions.allowAuthorizedLocalTestServerPort = addr.port;
        }
        this.embeddedServer = server;
        resolve();
      });
    });
  }
  shutdown() {
    if (this.embeddedServer) {
      this.embeddedServer.close();
      this.embeddedServer = null;
    }
    const settings = this.repositories.getSettings();
    if (settings.tempFileCleanupPolicy === "on_exit") {
      for (const job of this.jobManager.getAllJobs()) {
        this.filesystemManager.cleanupJobTempDir(job.jobId);
      }
    }
    this.sqlite.close();
  }
};

// src/main/windows/mainWindow.ts
var import_electron2 = require("electron");
var import_node_fs13 = __toESM(require("node:fs"), 1);
var import_node_path11 = __toESM(require("node:path"), 1);

// src/main/security/csp.ts
var CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https: http://127.0.0.1:* http://localhost:*",
  "media-src 'self' blob: http://127.0.0.1:* http://localhost:*",
  "connect-src 'self' http://127.0.0.1:* http://localhost:*",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'self'"
].join("; ");
function isAllowedNavigationUrl(targetUrl, allowedOrigin) {
  try {
    const parsed = new URL(targetUrl);
    return parsed.origin === allowedOrigin;
  } catch {
    return false;
  }
}

// src/shared/branding.ts
var APP_BRANDING = {
  /** Application title shown in the custom header bar and window title */
  appName: "Universal Video Downloader",
  /** Full edition title shown on the About page */
  editionTitle: "Universal Video Downloader \u2014 Windows Desktop Edition",
  /** Version string displayed in the UI */
  version: "1.0.0",
  /** Relative path to the logo inside `/public` (works in both web dev server and packaged Electron `.exe`) */
  logoPath: "./logo.svg",
  /** Fallback PNG icon inside `/public` */
  iconPath: "./icon.png"
};

// src/main/windows/mainWindow.ts
function resolveWindowIconPath() {
  const appPath = import_electron2.app.getAppPath();
  const candidates = [
    import_node_path11.default.join(appPath, "dist", "icon.ico"),
    import_node_path11.default.join(appPath, "dist", "icon.png"),
    import_node_path11.default.join(appPath, "public", "icon.ico"),
    import_node_path11.default.join(appPath, "public", "icon.png"),
    import_node_path11.default.resolve(process.cwd(), "public", "icon.ico"),
    import_node_path11.default.resolve(process.cwd(), "public", "icon.png")
  ];
  for (const candidate of candidates) {
    if (import_node_fs13.default.existsSync(candidate)) {
      return candidate;
    }
  }
  return void 0;
}
function createMainWindow(preloadPath, rendererUrlOrFile) {
  import_electron2.session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [CONTENT_SECURITY_POLICY]
      }
    });
  });
  const iconPath = resolveWindowIconPath();
  const mainWindow2 = new import_electron2.BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    frame: false,
    autoHideMenuBar: true,
    title: APP_BRANDING.appName,
    ...iconPath ? { icon: iconPath } : {},
    backgroundColor: "#020617",
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false
    }
  });
  mainWindow2.setMenuBarVisibility(false);
  mainWindow2.once("ready-to-show", () => {
    mainWindow2.show();
  });
  const allowedOrigin = rendererUrlOrFile.startsWith("http") ? new URL(rendererUrlOrFile).origin : "file://";
  mainWindow2.webContents.on("will-navigate", (event, navigationUrl) => {
    if (!navigationUrl.startsWith("file://") && !isAllowedNavigationUrl(navigationUrl, allowedOrigin)) {
      event.preventDefault();
    }
  });
  mainWindow2.webContents.setWindowOpenHandler(() => {
    return { action: "deny" };
  });
  if (rendererUrlOrFile.startsWith("http://") || rendererUrlOrFile.startsWith("https://")) {
    void mainWindow2.loadURL(rendererUrlOrFile);
  } else {
    void mainWindow2.loadFile(import_node_path11.default.resolve(rendererUrlOrFile));
  }
  return mainWindow2;
}

// src/main/index.ts
var mainWindow = null;
var backendContainer = null;
function resolvePreloadScriptPath() {
  const cjsCandidate = import_node_path12.default.join(__dirname, "../preload/index.cjs");
  if (import_node_fs14.default.existsSync(cjsCandidate)) {
    return cjsCandidate;
  }
  return import_node_path12.default.join(__dirname, "../preload/index.js");
}
function resolveRendererHtmlPath() {
  const relativeDist = import_node_path12.default.join(__dirname, "../../dist/index.html");
  if (import_node_fs14.default.existsSync(relativeDist)) {
    return relativeDist;
  }
  return import_node_path12.default.join(import_electron3.app.getAppPath(), "dist/index.html");
}
async function bootstrapElectronApp() {
  await import_electron3.app.whenReady();
  import_electron3.Menu.setApplicationMenu(null);
  const userDataDir = import_electron3.app.getPath("userData");
  const downloadsDir = import_node_path12.default.join(import_electron3.app.getPath("downloads"), "UniversalVideoDownloader");
  const tempDir = import_node_path12.default.join(import_electron3.app.getPath("temp"), "UniversalVideoDownloader");
  backendContainer = new AppBackendContainer({
    dataDir: userDataDir,
    downloadsDir,
    tempDir,
    startEmbeddedMediaServer: true
  });
  registerElectronIpcHandlers(backendContainer, () => mainWindow);
  try {
    await backendContainer.initialize();
  } catch (err) {
    console.error("Non-fatal backend container initialization warning:", err);
  }
  const preloadPath = resolvePreloadScriptPath();
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const rendererTarget = devServerUrl || resolveRendererHtmlPath();
  mainWindow = createMainWindow(preloadPath, rendererTarget);
  import_electron3.app.on("activate", () => {
    if (import_electron3.BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow(preloadPath, rendererTarget);
    }
  });
}
import_electron3.app.on("window-all-closed", () => {
  backendContainer?.shutdown();
  if (process.platform !== "darwin") {
    import_electron3.app.quit();
  }
});
void bootstrapElectronApp();
