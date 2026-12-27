import jwt from 'jsonwebtoken';

const DEVELOPMENT_JWT_SECRET = 'indusxr_super_secret_jwt_key_2026';
const DEVELOPMENT_UNITY_SECRET = 'indusxr_unity_bridge_secret_2026';
const VALID_UNITY_MODES = new Set(['DIGITAL_TWIN', 'AR', 'VR']);
const DEV_BYPASS_USER = {
  id: 'dev-admin',
  name: 'Plant Administrator (Dev)',
  email: 'admin@indusxr.io',
  role: 'ADMIN',
  badgeId: 'ADM-001'
};

let warnedJwtFallback = false;
let warnedUnityFallback = false;
let warnedAuthBypass = false;

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

export function isAuthBypassed() {
  if (isProduction()) return false;
  const enabled = String(process.env.DEV_SKIP_AUTH || '').trim() === 'true';
  if (enabled && !warnedAuthBypass) {
    warnedAuthBypass = true;
    console.warn('[Auth] DEV_SKIP_AUTH=true — authentication and authorization bypassed (local dev only).');
  }
  return enabled;
}

export function getJwtSecret() {
  const configured = process.env.JWT_SECRET;
  if (configured && configured.trim()) return configured;
  if (isProduction()) {
    throw new Error('JWT_SECRET must be set in production');
  }
  if (!warnedJwtFallback) {
    warnedJwtFallback = true;
    console.warn('[Auth] JWT_SECRET is not set; using the local development fallback.');
  }
  return DEVELOPMENT_JWT_SECRET;
}

export function getUnityLaunchSecret() {
  const configured = process.env.UNITY_LAUNCH_SECRET;
  if (configured && configured.trim()) return configured;
  if (isProduction()) {
    throw new Error('UNITY_LAUNCH_SECRET must be set in production');
  }
  if (!warnedUnityFallback) {
    warnedUnityFallback = true;
    console.warn('[Auth] UNITY_LAUNCH_SECRET is not set; using the local development fallback.');
  }
  return DEVELOPMENT_UNITY_SECRET;
}

function getBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
}

export function requireAuth(req, res, next) {
  if (isAuthBypassed()) {
    req.user = DEV_BYPASS_USER;
    req.authKind = 'user';
    return next();
  }
  const token = getBearerToken(req);
  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || !decoded.id || !decoded.role) {
      return res.status(401).json({ message: 'Invalid or expired authentication token' });
    }
    req.user = decoded;
    req.authKind = 'user';
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
}

export function requireAdmin(req, res, next) {
  if (isAuthBypassed()) {
    req.user = req.user || DEV_BYPASS_USER;
    return next();
  }
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({ message: 'Administrator privileges required' });
  }
  next();
}

export function verifyUnityLaunchToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : req.query.token;
  if (!token) {
    return res.status(401).json({ message: 'Unity launch token missing' });
  }
  try {
    const decoded = jwt.verify(token, getUnityLaunchSecret());
    if (!decoded || !decoded.sessionId || !decoded.machineId) {
      return res.status(401).json({ message: 'Unity launch token expired or invalid' });
    }
    req.unitySession = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Unity launch token expired or invalid' });
  }
}

/**
 * Accept either a normal user JWT or a Unity launch token on endpoints shared by
 * the website/mobile app and the Unity digital twin.
 */
export function requireAuthOrUnityLaunchToken(req, res, next) {
  if (isAuthBypassed()) {
    req.user = DEV_BYPASS_USER;
    req.authKind = 'user';
    return next();
  }
  const token = getBearerToken(req);
  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const decodedUser = jwt.verify(token, getJwtSecret());
    if (decodedUser && decodedUser.id && decodedUser.role) {
      req.user = decodedUser;
      req.authKind = 'user';
      return next();
    }
  } catch (err) {
    // Fall through to the Unity launch token check.
  }

  try {
    const decodedUnity = jwt.verify(token, getUnityLaunchSecret());
    if (
      !decodedUnity ||
      !decodedUnity.sessionId ||
      !decodedUnity.machineId ||
      !VALID_UNITY_MODES.has(decodedUnity.mode)
    ) {
      return res.status(401).json({ message: 'Invalid or expired authentication token' });
    }
    req.unitySession = decodedUnity;
    req.authKind = 'unity';
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
}

export function isSessionOwnerOrAdmin(req, session) {
  if (isAuthBypassed()) return true;
  if (!req.user || !session) return false;
  if (req.user.role === 'ADMIN') return true;
  return Boolean(req.user.badgeId && req.user.badgeId === session.technicianBadgeId);
}
