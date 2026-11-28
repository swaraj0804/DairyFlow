import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export interface AuthPayload {
  uid: string;
  email?: string | null;
}

export interface AuthRequest extends Request {
  user?: AuthPayload;
}

export const SESSION_COOKIE_NAME = 'dairyflow_session';

let fallbackSecret: string | null = null;

export const getJwtSecret = (): string => {
  const configured = process.env.JWT_SECRET?.trim().replace(/^["']|["']$/g, '').trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  if (!fallbackSecret) {
    fallbackSecret = crypto.randomBytes(32).toString('hex');
    if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
      console.warn(
        '[Auth] JWT_SECRET environment variable is not set. Using an ephemeral runtime secret — set JWT_SECRET in your deployment environment variables so sessions persist across serverless cold starts.'
      );
    }
  }
  return fallbackSecret;
};

export const signAuthToken = (payload: AuthPayload): string => {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '30d' });
};

const isSecureRequest = (req: Request): boolean => {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  return req.secure || Boolean(process.env.VERCEL);
};

export const setAuthCookie = (req: Request, res: Response, token: string): void => {
  const secure = isSecureRequest(req);
  const maxAgeSeconds = 30 * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
};

export const clearAuthCookie = (req: Request, res: Response): void => {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
};

const parseCookies = (cookieHeader?: string): Record<string, string> => {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
};

const isOriginAllowedForCookieMutation = (req: Request): boolean => {
  if (req.headers['x-requested-with']) {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!origin || !host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host.split(',')[0].trim();
  } catch {
    return false;
  }
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  let token: string | undefined;
  let usedCookieAuth = false;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice('Bearer '.length).trim();
    if (candidate && candidate !== 'null' && candidate !== 'undefined') {
      token = candidate;
    }
  }

  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    if (cookieToken) {
      token = cookieToken;
      usedCookieAuth = true;
    }
  }

  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing session token' });
    return;
  }

  // Enforce CSRF protection on cookie-authenticated state-changing requests
  const method = req.method.toUpperCase();
  if (usedCookieAuth && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    if (!isOriginAllowedForCookieMutation(req)) {
      res.status(403).json({ error: 'Forbidden: Cross-origin request blocked' });
      return;
    }
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthPayload;
    if (!decoded || !decoded.uid) {
      res.status(401).json({ error: 'Unauthorized: Invalid token payload' });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
    return;
  }
};
