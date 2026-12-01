import { createHash, randomBytes } from 'node:crypto';
import { supabaseUrl, publishableKey } from '../lib/lapwing-config.js';

const sessionCookie = '__Secure-lapwing-session';
const verifierCookie = '__Secure-lapwing-verifier';
const storagePath = '/rest/v1/lapwing_sync_devices';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function cookie(request, key) {
  return request.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(key + '='))?.slice(key.length + 1);
}

function setCookie(path, key, value, seconds) {
  return key + '=' + value + '; Path=' + path + '; HttpOnly; Secure; SameSite=Lax; Max-Age=' + seconds;
}

function tokenRequest(grant, body) {
  return fetch(supabaseUrl + '/auth/v1/token?grant_type=' + grant, {
    method: 'POST',
    headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000)
  });
}

function sessionValue(result) {
  const { access_token, refresh_token, expires_at, expires_in } = result;
  if (typeof access_token !== 'string' || typeof refresh_token !== 'string') return null;
  return { access_token, refresh_token, expires_at: expires_at ?? Math.floor(Date.now() / 1000) + expires_in };
}

function saveSession(path, session) {
  return setCookie(path, sessionCookie, Buffer.from(JSON.stringify(session)).toString('base64url'), 60 * 60 * 24 * 90);
}

function redirect(response, url, cookies = []) {
  if (cookies.length) response.setHeader('Set-Cookie', cookies);
  return response.redirect(303, url);
}

function supabaseHeaders(token) {
  return { apikey: publishableKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
}

async function getSession(request, response, path) {
  const raw = cookie(request, sessionCookie);
  if (!raw) return null;
  let session;
  try { session = sessionValue(JSON.parse(Buffer.from(raw, 'base64url').toString())); } catch { return null; }
  if (!session) return null;
  if (session.expires_at > Date.now() / 1000 + 30) return session;
  const result = await tokenRequest('refresh_token', { refresh_token: session.refresh_token });
  if (result.status >= 500 || result.status === 429) throw Error('Session service unavailable');
  if (!result.ok) return null;
  session = sessionValue(await result.json());
  if (session) response.setHeader('Set-Cookie', saveSession(path, session));
  return session;
}

export default function handler(request, response) {
  return handleLapwing(request, response, 'https://steno-jig-sooty.vercel.app', '');
}

export async function handleLapwing(request, response, origin, mount) {
  const home = mount + '/';
  const path = mount + '/api/lapwing';
  const callback = origin + path + '?action=callback';
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Referrer-Policy', 'no-referrer');
  const action = request.query.action;
  try {
    if (request.method === 'GET' && action === 'sign-in') {
      const verifier = randomBytes(48).toString('base64url');
      const challenge = createHash('sha256').update(verifier).digest('base64url');
      const params = new URLSearchParams({ provider: 'google', redirect_to: callback, code_challenge: challenge, code_challenge_method: 's256', prompt: 'select_account' });
      return redirect(response, supabaseUrl + '/auth/v1/authorize?' + params, [setCookie(path, verifierCookie, verifier, 600)]);
    }
    if (request.method === 'GET' && action === 'callback') {
      const verifier = cookie(request, verifierCookie);
      const clear = setCookie(path, verifierCookie, '', 0);
      if (typeof request.query.code !== 'string' || !verifier) return redirect(response, home + '?sync=error', [clear]);
      const exchange = await tokenRequest('pkce', { auth_code: request.query.code, code_verifier: verifier });
      const session = exchange.ok ? sessionValue(await exchange.json()) : null;
      return redirect(response, session ? home + '?sync=connected' : home + '?sync=error', session ? [clear, saveSession(path, session)] : [clear]);
    }
    if (request.method !== 'POST') return response.status(405).json({ error: 'Unsupported method' });
    if (request.headers.origin !== origin || !request.headers['content-type']?.startsWith('application/json')) {
      return response.status(403).json({ error: 'Request origin is not allowed' });
    }
    if (action === 'sign-out') {
      response.setHeader('Set-Cookie', setCookie(path, sessionCookie, '', 0));
      return response.status(200).json({ signedOut: true });
    }
    if (action !== 'sync') return response.status(400).json({ error: 'Unknown action' });
    const session = await getSession(request, response, path);
    if (!session) return response.status(401).json({ error: 'Sign in to sync progress' });
    const headers = supabaseHeaders(session.access_token);
    const settings = { headers, signal: AbortSignal.timeout(5000) };
    const identity = await fetch(supabaseUrl + '/auth/v1/user', settings);
    if (identity.status === 401 || identity.status === 403) return response.status(401).json({ error: 'Sign in again to sync progress' });
    if (!identity.ok) throw Error('Account verification unavailable');
    const { id } = await identity.json();
    if (!uuid.test(id ?? '')) return response.status(401).json({ error: 'Invalid account' });

    const { owner, device, snapshot } = request.body ?? {};
    if (owner !== undefined && owner !== id) return response.status(409).json({ error: 'This browser is linked to another account' });
    if (device !== undefined || snapshot !== undefined) {
      if (owner !== id || typeof device !== 'string' || !uuid.test(device) || snapshot?.version !== 1
        || Buffer.byteLength(JSON.stringify(snapshot)) > 131072) {
        return response.status(400).json({ error: 'Invalid progress snapshot' });
      }
      const write = await fetch(supabaseUrl + storagePath + '?on_conflict=user_id,device', {
        ...settings, method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: id, device, snapshot })
      });
      if (!write.ok) throw Error('Progress write unavailable');
    }
    const read = await fetch(supabaseUrl + storagePath + '?select=device,snapshot&user_id=eq.' + id + '&limit=100', settings);
    if (!read.ok) throw Error('Progress read unavailable');
    return response.status(200).json({ id, devices: await read.json() });
  } catch {
    if (action === 'callback') return redirect(response, home + '?sync=error', [setCookie(path, verifierCookie, '', 0)]);
    return response.status(503).json({ error: 'Cloud sync temporarily unavailable' });
  }
}
