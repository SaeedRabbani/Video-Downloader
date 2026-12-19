import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { isValidProxyUrl, maskProxyUrl } from '../../shared/schemas/validation';
import { PublicIpCheckResult } from '../../shared/types';

interface IpLookupEndpoint {
  url: string;
  parse: (json: Record<string, unknown>) => {
    ip: string | null;
    country: string | null;
    countryCode: string | null;
    city: string | null;
    isp: string | null;
  };
}

const IP_LOOKUP_ENDPOINTS: IpLookupEndpoint[] = [
  {
    url: 'https://ipwho.is/',
    parse: (j) => {
      const connection =
        j.connection && typeof j.connection === 'object'
          ? (j.connection as Record<string, unknown>)
          : null;
      return {
        ip: typeof j.ip === 'string' ? j.ip : null,
        country: typeof j.country === 'string' ? j.country : null,
        countryCode: typeof j.country_code === 'string' ? j.country_code : null,
        city: typeof j.city === 'string' ? j.city : null,
        isp:
          (connection && typeof connection.isp === 'string' ? connection.isp : null) ||
          (connection && typeof connection.org === 'string' ? connection.org : null) ||
          null,
      };
    },
  },
  {
    url: 'https://api.ipify.org?format=json',
    parse: (j) => ({
      ip: typeof j.ip === 'string' ? j.ip : null,
      country: null,
      countryCode: null,
      city: null,
      isp: null,
    }),
  },
];

const DEFAULT_TIMEOUT_MS = 10_000;

function readOnce(socket: net.Socket, maxBytes: number, timeoutMs: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const onData = (chunk: Buffer) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(chunk.subarray(0, maxBytes));
    };
    const onErr = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };
    const onClose = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Proxy connection closed unexpectedly.'));
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Proxy handshake timed out.'));
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      socket.removeListener('data', onData);
      socket.removeListener('error', onErr);
      socket.removeListener('close', onClose);
    };

    socket.once('data', onData);
    socket.once('error', onErr);
    socket.once('close', onClose);
  });
}

async function openSocks5Tunnel(
  proxyUrl: URL,
  targetHost: string,
  targetPort: number,
  timeoutMs: number
): Promise<net.Socket> {
  const proxyHost = proxyUrl.hostname;
  const proxyPort = Number(proxyUrl.port) || 1080;
  const username = proxyUrl.username ? decodeURIComponent(proxyUrl.username) : '';
  const password = proxyUrl.password ? decodeURIComponent(proxyUrl.password) : '';
  const hasAuth = Boolean(username || password);

  const socket = await new Promise<net.Socket>((resolve, reject) => {
    const s = net.connect({ host: proxyHost, port: proxyPort });
    const timer = setTimeout(() => {
      s.destroy();
      reject(new Error(`Timed out connecting to SOCKS5 proxy at ${proxyHost}:${proxyPort}.`));
    }, timeoutMs);

    s.once('connect', () => {
      clearTimeout(timer);
      resolve(s);
    });
    s.once('error', (err) => {
      clearTimeout(timer);
      reject(new Error(`SOCKS5 proxy connection failed: ${err.message}`));
    });
  });

  try {
    // 1. Greeting: VER=5, NMETHODS, METHODS (0x00 no auth, optional 0x02 user/pass)
    const methods = hasAuth ? [0x00, 0x02] : [0x00];
    socket.write(Buffer.from([0x05, methods.length, ...methods]));
    const greetResp = await readOnce(socket, 2, timeoutMs);
    if (greetResp.length < 2 || greetResp[0] !== 0x05) {
      throw new Error('Invalid SOCKS5 greeting response.');
    }
    const chosenMethod = greetResp[1];
    if (chosenMethod === 0xff) {
      throw new Error('SOCKS5 proxy rejected authentication methods.');
    }

    // 2. RFC 1929 username/password auth if requested
    if (chosenMethod === 0x02) {
      const userBuf = Buffer.from(username, 'utf8');
      const passBuf = Buffer.from(password, 'utf8');
      if (userBuf.length > 255 || passBuf.length > 255) {
        throw new Error('SOCKS5 proxy credentials exceed maximum length.');
      }
      const authReq = Buffer.concat([
        Buffer.from([0x01, userBuf.length]),
        userBuf,
        Buffer.from([passBuf.length]),
        passBuf,
      ]);
      socket.write(authReq);
      const authResp = await readOnce(socket, 2, timeoutMs);
      if (authResp.length < 2 || authResp[1] !== 0x00) {
        throw new Error('SOCKS5 proxy authentication failed.');
      }
    }

    // 3. CONNECT request using domain name (ATYP=0x03) so DNS resolves at proxy side
    const hostBuf = Buffer.from(targetHost, 'utf8');
    const portBuf = Buffer.alloc(2);
    portBuf.writeUInt16BE(targetPort, 0);
    const connectReq = Buffer.concat([
      Buffer.from([0x05, 0x01, 0x00, 0x03, hostBuf.length]),
      hostBuf,
      portBuf,
    ]);
    socket.write(connectReq);

    const connectResp = await readOnce(socket, 256, timeoutMs);
    if (connectResp.length < 2 || connectResp[0] !== 0x05 || connectResp[1] !== 0x00) {
      throw new Error(`SOCKS5 proxy CONNECT failed (code ${connectResp[1] ?? 'unknown'}).`);
    }

    return socket;
  } catch (err) {
    socket.destroy();
    throw err;
  }
}

async function openHttpConnectTunnel(
  proxyUrl: URL,
  targetHost: string,
  targetPort: number,
  timeoutMs: number
): Promise<net.Socket> {
  const isHttpsProxy = proxyUrl.protocol.toLowerCase() === 'https:';
  const proxyHost = proxyUrl.hostname;
  const proxyPort = Number(proxyUrl.port) || (isHttpsProxy ? 443 : 80);

  const headers: Record<string, string> = {
    Host: `${targetHost}:${targetPort}`,
    'Proxy-Connection': 'keep-alive',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  };
  if (proxyUrl.username || proxyUrl.password) {
    const creds = `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`;
    headers['Proxy-Authorization'] = `Basic ${Buffer.from(creds, 'utf8').toString('base64')}`;
  }

  return new Promise<net.Socket>((resolve, reject) => {
    const requester = isHttpsProxy ? https.request : http.request;
    const req = requester({
      host: proxyHost,
      port: proxyPort,
      method: 'CONNECT',
      path: `${targetHost}:${targetPort}`,
      headers,
      timeout: timeoutMs,
    });

    req.once('connect', (res, socket) => {
      if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
        resolve(socket);
      } else {
        socket.destroy();
        if (res.statusCode === 407) {
          reject(new Error('HTTP proxy requires authentication (HTTP 407). Add username:password@ to the proxy URL.'));
        } else {
          reject(new Error(`HTTP proxy rejected CONNECT tunnel (HTTP ${res.statusCode || 'error'}).`));
        }
      }
    });

    req.once('timeout', () => {
      req.destroy();
      reject(new Error(`Timed out connecting to HTTP proxy at ${proxyHost}:${proxyPort}.`));
    });

    req.once('error', (err) => {
      reject(new Error(`HTTP proxy connection failed: ${err.message}`));
    });

    req.end();
  });
}

const HTTP_PROXY_FALLBACK_ENDPOINTS: IpLookupEndpoint[] = [
  {
    url: 'http://ip-api.com/json/?fields=status,message,country,countryCode,city,isp,query',
    parse: (j) => ({
      ip: j.status === 'success' && typeof j.query === 'string' ? j.query : null,
      country: typeof j.country === 'string' ? j.country : null,
      countryCode: typeof j.countryCode === 'string' ? j.countryCode : null,
      city: typeof j.city === 'string' ? j.city : null,
      isp: typeof j.isp === 'string' ? j.isp : null,
    }),
  },
  {
    url: 'http://api.ipify.org?format=json',
    parse: (j) => ({
      ip: typeof j.ip === 'string' ? j.ip : null,
      country: null,
      countryCode: null,
      city: null,
      isp: null,
    }),
  },
];

function fetchJsonViaPlainHttpProxy(
  proxyUrl: URL,
  targetUrl: URL,
  timeoutMs: number
): Promise<Record<string, unknown>> {
  const isHttpsProxy = proxyUrl.protocol.toLowerCase() === 'https:';
  const proxyHost = proxyUrl.hostname;
  const proxyPort = Number(proxyUrl.port) || (isHttpsProxy ? 443 : 80);

  const headers: Record<string, string> = {
    Host: targetUrl.hostname,
    Accept: 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Connection: 'close',
  };
  if (proxyUrl.username || proxyUrl.password) {
    const creds = `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`;
    headers['Proxy-Authorization'] = `Basic ${Buffer.from(creds, 'utf8').toString('base64')}`;
  }

  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const requester = isHttpsProxy ? https.request : http.request;
    const req = requester(
      {
        host: proxyHost,
        port: proxyPort,
        method: 'GET',
        path: targetUrl.toString(),
        headers,
        timeout: timeoutMs,
      },
      (res) => {
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          if (res.statusCode === 407) {
            reject(new Error('HTTP proxy requires authentication (HTTP 407). Add username:password@ to the proxy URL.'));
          } else {
            reject(new Error(`HTTP proxy returned HTTP ${res.statusCode || 0}.`));
          }
          return;
        }
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          data += chunk;
          if (data.length > 256 * 1024) {
            req.destroy(new Error('Response too large.'));
          }
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data) as Record<string, unknown>);
          } catch {
            reject(new Error('Invalid JSON returned through HTTP proxy.'));
          }
        });
      }
    );

    req.once('timeout', () => {
      req.destroy(new Error(`Timed out connecting to HTTP proxy at ${proxyHost}:${proxyPort}.`));
    });
    req.once('error', (err) => {
      reject(new Error(`HTTP proxy connection failed: ${err.message}`));
    });
    req.end();
  });
}

async function fetchJsonOverSocket(
  tunnelSocket: net.Socket,
  targetUrl: URL,
  timeoutMs: number
): Promise<Record<string, unknown>> {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    let settled = false;
    const finish = (err?: Error, value?: Record<string, unknown>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        tlsSocket.destroy();
        tunnelSocket.destroy();
        reject(err);
      } else {
        tlsSocket.end();
        resolve(value!);
      }
    };

    const timer = setTimeout(() => {
      finish(new Error('IP lookup request timed out through proxy.'));
    }, timeoutMs);

    const tlsSocket = tls.connect({
      socket: tunnelSocket,
      servername: targetUrl.hostname,
      rejectUnauthorized: true,
    });

    tlsSocket.once('error', (err) => finish(err));

    const pathWithQuery = `${targetUrl.pathname || '/'}${targetUrl.search || ''}`;
    const reqLines = [
      `GET ${pathWithQuery} HTTP/1.1`,
      `Host: ${targetUrl.hostname}`,
      'User-Agent: Mozilla/5.0 (compatible; DesktopIPCheck/1.0)',
      'Accept: application/json',
      'Connection: close',
      '',
      '',
    ];

    tlsSocket.once('secureConnect', () => {
      tlsSocket.write(reqLines.join('\r\n'));
    });

    const chunks: Buffer[] = [];
    tlsSocket.on('data', (chunk) => {
      chunks.push(chunk);
      const total = chunks.reduce((sum, c) => sum + c.length, 0);
      if (total > 256 * 1024) {
        finish(new Error('Unexpectedly large response from IP lookup endpoint.'));
      }
    });

    tlsSocket.once('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const splitIdx = raw.indexOf('\r\n\r\n');
        if (splitIdx === -1) {
          finish(new Error('Malformed HTTP response from IP lookup endpoint.'));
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
        const parsed = JSON.parse(body.trim()) as Record<string, unknown>;
        finish(undefined, parsed);
      } catch (err) {
        finish(err instanceof Error ? err : new Error('Failed to parse IP lookup response.'));
      }
    });
  });
}

function decodeChunkedBody(body: string): string {
  let out = '';
  let idx = 0;
  while (idx < body.length) {
    const lineEnd = body.indexOf('\r\n', idx);
    if (lineEnd === -1) break;
    const sizeHex = body.slice(idx, lineEnd).split(';')[0].trim();
    const size = parseInt(sizeHex, 16);
    if (!Number.isFinite(size) || size <= 0) break;
    idx = lineEnd + 2;
    out += body.slice(idx, idx + size);
    idx += size + 2;
  }
  return out;
}

function fetchJsonDirect(targetUrl: URL, timeoutMs: number): Promise<Record<string, unknown>> {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const req = https.get(
      {
        hostname: targetUrl.hostname,
        port: Number(targetUrl.port) || 443,
        path: `${targetUrl.pathname || '/'}${targetUrl.search || ''}`,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; DesktopIPCheck/1.0)',
          Accept: 'application/json',
        },
        timeout: timeoutMs,
      },
      (res) => {
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          reject(new Error(`IP lookup endpoint returned HTTP ${res.statusCode || 0}.`));
          return;
        }
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          data += chunk;
          if (data.length > 256 * 1024) {
            req.destroy(new Error('Response too large.'));
          }
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data) as Record<string, unknown>);
          } catch {
            reject(new Error('Invalid JSON returned by IP lookup service.'));
          }
        });
      }
    );

    req.once('timeout', () => {
      req.destroy(new Error('Direct IP check timed out.'));
    });
    req.once('error', (err) => reject(err));
  });
}

export async function checkCurrentPublicIp(options: {
  proxyUrl?: string | null;
  proxyName?: string | null;
  timeoutMs?: number;
}): Promise<PublicIpCheckResult> {
  const checkedAt = new Date().toISOString();
  const startedAt = Date.now();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const rawProxy = (options.proxyUrl || '').trim();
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
      error: 'Invalid proxy URL format. Use http://, https://, socks5://, or socks5h://.',
      checkedAt,
    };
  }

  let parsedProxy: URL | null = null;
  if (viaProxy) {
    parsedProxy = new URL(rawProxy);
    const proto = parsedProxy.protocol.toLowerCase();
    if (proto === 'socks4:') {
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
        error: 'SOCKS4 IP verification is not supported. Use HTTP, HTTPS, or SOCKS5.',
        checkedAt,
      };
    }
  }

  let lastError: string = 'Unable to determine public IP address.';

  for (const endpoint of IP_LOOKUP_ENDPOINTS) {
    const targetUrl = new URL(endpoint.url);
    const targetPort = Number(targetUrl.port) || 443;
    try {
      let json: Record<string, unknown>;
      if (parsedProxy) {
        const proto = parsedProxy.protocol.toLowerCase();
        const tunnel =
          proto === 'socks5:' || proto === 'socks5h:'
            ? await openSocks5Tunnel(parsedProxy, targetUrl.hostname, targetPort, timeoutMs)
            : await openHttpConnectTunnel(parsedProxy, targetUrl.hostname, targetPort, timeoutMs);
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
          checkedAt,
        };
      }
      if (typeof json.message === 'string' && json.message.trim()) {
        lastError = json.message.trim();
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  // Fallback for HTTP-only proxies that do not support HTTPS CONNECT tunneling
  if (parsedProxy) {
    const proto = parsedProxy.protocol.toLowerCase();
    if (proto === 'http:' || proto === 'https:') {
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
              checkedAt,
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
    if (proto === 'http:') {
      lastError =
        'Proxy dropped the connection (read ECONNRESET). The server may be offline, blocking the request, expecting socks5:// instead of http://, or requiring https:// / username:password@.';
    } else {
      lastError =
        'Proxy dropped the connection (read ECONNRESET). Check that the proxy is online, uses the correct protocol (http:// vs socks5://), and includes valid credentials if required.';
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
    checkedAt,
  };
}
