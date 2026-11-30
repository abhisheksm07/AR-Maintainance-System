import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'indusxr_super_secret_jwt_key_2026');
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
}

export function requireAdmin(req, res, next) {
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
    const decoded = jwt.verify(
      token,
      process.env.UNITY_LAUNCH_SECRET || 'indusxr_unity_bridge_secret_2026'
    );
    req.unitySession = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Unity launch token expired or invalid' });
  }
}
