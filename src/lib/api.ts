import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { SITE } from './links';
import { secure } from './secure';

/**
 * Client for the website's /api/mobile/v1 endpoints.
 *
 * Signing in returns a short-lived access token (15 min) and a refresh token. Both are kept
 * in secure storage. When a call gets 401, the client swaps the refresh token for a new pair
 * once and retries; if that fails the session has ended and `onSessionEnded` signs out.
 *
 * Set EXPO_PUBLIC_API_URL (see .env.example) to use a local website during development.
 */
const API = `${(process.env.EXPO_PUBLIC_API_URL || SITE).replace(/\/+$/, '')}/api/mobile/v1`;

const KEYS = { session: 'wsh.session', deviceId: 'wsh.deviceId' };

export type ApiUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  /** Profile details; older saved sessions may not have them. */
  phone?: string | null;
  gender?: 'male' | 'female';
  city?: string | null;
  state?: string | null;
  country?: string | null;
  createdAt: string;
  /** Faint id drawn over videos, e.g. "WSH-1A2B3C4D". */
  watermark: string;
};

type Session = { accessToken: string; refreshToken: string; user: ApiUser };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** Extra facts some errors carry, e.g. the phones for `device_limit`. */
    public details?: any,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const NETWORK_MESSAGE = "Can't reach Women Skills Hub. Check your internet connection and try again.";

let session: Session | null = null;
let refreshing: Promise<boolean> | null = null;
let onSessionEnded: () => void = () => {};

/** Called once by the app store, so an ended session signs the student out everywhere. */
export function setSessionEndedHandler(fn: () => void) {
  onSessionEnded = fn;
}

/** A random id for this install, kept until the app is deleted. Not secret: it names the phone. */
async function deviceId() {
  let id = await secure.get(KEYS.deviceId);
  if (!id) {
    id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    await secure.set(KEYS.deviceId, id);
  }
  return id;
}

/** This phone's id, as the website knows it (saved-lesson licences name it). */
export const phoneId = () => deviceId();

async function device() {
  return {
    id: await deviceId(),
    name: Device.deviceName || Device.modelName || 'Phone',
    // The web preview is only for development; the API knows phones.
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    appVersion: Constants.expoConfig?.version,
  };
}

async function save(next: Session | null) {
  session = next;
  if (next) await secure.set(KEYS.session, JSON.stringify(next));
  else await secure.remove(KEYS.session);
}

async function send(path: string, init: { method?: string; body?: unknown; token?: string | null }) {
  let res: Response;
  try {
    res = await fetch(API + path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: {
        Accept: 'application/json',
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, 'offline', NETWORK_MESSAGE);
  }
  const json = await res.json().catch(() => null);
  if (json?.ok) return json.data;
  throw new ApiError(res.status, json?.error?.code ?? 'server_error', json?.error?.message ?? 'Something went wrong. Please try again.', json?.error?.details);
}

/** Swaps the refresh token for a new pair. Only one swap runs at a time. */
function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const current = session;
    if (!current) return false;
    try {
      const data = await send('/auth/refresh', { body: { refreshToken: current.refreshToken, deviceId: await deviceId() } });
      await save({ ...current, accessToken: data.accessToken, refreshToken: data.refreshToken });
      return true;
    } catch (e) {
      // Offline or a server hiccup: keep the session and let the caller show the error.
      if (e instanceof ApiError && (e.status === 0 || e.status >= 500 || e.code === 'token_rotated' || e.code === 'too_many_attempts')) throw e;
      await save(null);
      onSessionEnded();
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** A signed-in call. Refreshes the access token once if it has expired. */
export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!session) throw new ApiError(401, 'unauthorized', 'Please sign in again.');
  try {
    return await send(path, { ...init, token: session.accessToken });
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401 || e.code === 'session_ended') {
      if (e instanceof ApiError && (e.code === 'session_ended' || e.code === 'account_disabled')) {
        await save(null);
        onSessionEnded();
      }
      throw e;
    }
    if (!(await refresh())) throw new ApiError(401, 'session_ended', 'Please sign in again.');
    return send(path, { ...init, token: session!.accessToken });
  }
}

/** The session saved on this phone, if any. Called while the splash screen is up. */
export async function restoreSession(): Promise<ApiUser | null> {
  const raw = await secure.get(KEYS.session).catch(() => null);
  if (!raw) return null;
  try {
    session = JSON.parse(raw) as Session;
    return session.user;
  } catch {
    await save(null);
    return null;
  }
}

/** A call that needs no sign-in, e.g. asking for a password code. */
export function publicApi<T = any>(path: string, body: unknown): Promise<T> {
  return send(path, { body });
}

export async function signInWithPassword(email: string, password: string): Promise<ApiUser> {
  const data = await send('/auth/sign-in', { body: { email: email.trim(), password, device: await device() } });
  await save({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
  return data.user;
}

/** Signs in with an ID token from Google's account picker (see lib/google.ts). */
export async function signInWithGoogle(idToken: string): Promise<ApiUser> {
  const data = await send('/auth/google', { body: { idToken, device: await device() } });
  await save({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
  return data.user;
}

/** Signs this phone out on the server (best effort) and forgets the session. */
export async function signOutSession() {
  const token = session?.accessToken;
  await save(null);
  if (token) await send('/auth/sign-out', { method: 'POST', token }).catch(() => {});
}

export function updateStoredUser(user: ApiUser) {
  if (session) void save({ ...session, user });
}

const ORIGIN = API.replace(/\/api\/mobile\/v1$/, '');

/** A fresh access token for a request outside `api()` (e.g. a file download). */
export async function accessToken(): Promise<string> {
  if (!session) throw new ApiError(401, 'unauthorized', 'Please sign in again.');
  // Refresh a little before the 15-minute token runs out.
  let exp = 0;
  try {
    const part = session.accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    exp = Number(JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')))?.exp ?? 0);
  } catch {
    // Unreadable: treat as expired and refresh.
  }
  if (exp * 1000 - Date.now() < 60_000 && !(await refresh())) throw new ApiError(401, 'session_ended', 'Please sign in again.');
  return session!.accessToken;
}

/** Full address of a website path such as `/api/certificates/…/download`. */
export const siteUrl = (path: string) => `${ORIGIN}${path}`;
