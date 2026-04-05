import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import passport from '../config/passport';
import { createUser, findUserByEmail } from '../models/user.model';
import { hashPassword, comparePassword } from '../utils/password';
import { generateToken } from '../utils/jwt';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';

const router = Router();

// Validation middleware
const registerValidation = [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters long'),
    body('full_name').optional().trim().isLength({ min: 1 }),
];

const loginValidation = [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
];

// Register with email/password
router.post('/register', registerValidation, async (req: Request, res: Response) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            res.status(400).json({ errors: errors.array() });
            return;
        }

        const { email, password, full_name } = req.body;

        // Check if user already exists
        const existingUser = await findUserByEmail(email);
        if (existingUser) {
            res.status(400).json({ error: 'User with this email already exists' });
            return;
        }

        // Hash password
        const password_hash = await hashPassword(password);

        // Create user
        const user = await createUser({
            email,
            password_hash,
            full_name,
            auth_provider: 'email',
            email_verified: false,
        });

        // Generate JWT token
        const token = generateToken({
            userId: user.id,
            email: user.email,
        });

        res.status(201).json({
            message: 'User registered successfully',
            token,
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                profile_image_url: user.profile_image_url,
                auth_provider: user.auth_provider,
            },
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Failed to register user' });
    }
});

// Login with email/password
router.post('/login', loginValidation, async (req: Request, res: Response) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            res.status(400).json({ errors: errors.array() });
            return;
        }

        const { email, password } = req.body;

        // Find user
        const user = await findUserByEmail(email);
        if (!user || !user.password_hash) {
            res.status(401).json({ error: 'Invalid email or password' });
            return;
        }

        // Check if user is active
        if (!user.is_active) {
            res.status(401).json({ error: 'Account is deactivated' });
            return;
        }

        // Verify password
        const isValidPassword = await comparePassword(password, user.password_hash);
        if (!isValidPassword) {
            res.status(401).json({ error: 'Invalid email or password' });
            return;
        }

        // Generate JWT token
        const token = generateToken({
            userId: user.id,
            email: user.email,
        });

        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                profile_image_url: user.profile_image_url,
                auth_provider: user.auth_provider,
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Failed to login' });
    }
});

// Google OAuth - Initiate
router.get(
    '/google',
    passport.authenticate('google', {
        scope: ['profile', 'email'],
    })
);

// Google OAuth - Callback
router.get(
    '/google/callback',
    passport.authenticate('google', { session: false, failureRedirect: '/login' }),
    async (req: Request, res: Response) => {
        try {
            const user = req.user as any;

            if (!user) {
                res.redirect(`${process.env.CLIENT_URL}/login?error=authentication_failed`);
                return;
            }

            // Generate JWT token
            const token = generateToken({
                userId: user.id,
                email: user.email,
            });

            // Redirect to client with token
            res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${token}`);
        } catch (error) {
            console.error('Google OAuth callback error:', error);
            res.redirect(`${process.env.CLIENT_URL}/login?error=authentication_failed`);
        }
    }
);

// Get current user (protected route)
router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const { findUserById } = await import('../models/user.model');
        const user = await findUserById(req.user!.userId);

        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        res.json({
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                profile_image_url: user.profile_image_url,
                auth_provider: user.auth_provider,
                email_verified: user.email_verified,
                created_at: user.created_at,
            },
        });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Failed to get user' });
    }
});

export default router;
