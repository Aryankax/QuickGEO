import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { findUserById } from '../models/user.model';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        userId: string;
        email: string;
    };
}

export const authenticate = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        console.log('=== AUTH MIDDLEWARE DEBUG ===');
        console.log('Auth header:', authHeader);
        console.log('Headers:', req.headers);

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            console.error('❌ No valid auth header');
            res.status(401).json({ error: 'No token provided' });
            return;
        }

        const token = authHeader.substring(7);
        console.log('Token extracted:', token.substring(0, 20) + '...');

        const decoded = verifyToken(token);
        console.log('Token decoded:', decoded);

        // Verify user still exists and is active
        const user = await findUserById(decoded.userId);
        console.log('User found:', !!user);
        console.log('User active:', user?.is_active);

        if (!user || !user.is_active) {
            console.error('❌ User not found or inactive');
            res.status(401).json({ error: 'Invalid token' });
            return;
        }

        // Set user with both id and userId for compatibility
        req.user = {
            id: decoded.userId,
            userId: decoded.userId,
            email: decoded.email
        };
        console.log('✅ Authentication successful, user:', req.user);
        next();
    } catch (error) {
        console.error('❌ Auth error:', error);
        res.status(401).json({ error: 'Invalid token' });
    }
};
