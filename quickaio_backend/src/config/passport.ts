import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { findUserByGoogleId, findUserByEmail, createUser } from '../models/user.model';

passport.serializeUser((user, done) => {
    done(null, (user as any).id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const { findUserById } = await import('../models/user.model');
        const user = await findUserById(id as string);
        done(null, user);
    } catch (error) {
        done(error, null);
    }
});

// Google OAuth Strategy
passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID || '',
            clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
            callbackURL: process.env.GOOGLE_CALLBACK_URL || '',
        },
        async (
            _accessToken,
            _refreshToken,
            profile,
            done
        ) => {
            try {
                // Check if user exists with this Google ID
                let user = await findUserByGoogleId(profile.id);

                if (user) {
                    return done(null, user);
                }

                // Check if user exists with this email
                const email = profile.emails?.[0]?.value;
                if (!email) {
                    return done(new Error('No email found in Google profile'));
                }

                user = await findUserByEmail(email);

                if (user) {
                    // User exists with email but not Google ID - this is a security concern
                    // For now, we'll create a new account. In production, you might want to
                    // handle this differently (e.g., ask user to link accounts)
                    return done(
                        new Error('An account with this email already exists. Please sign in with email/password.')
                    );
                }

                // Create new user
                const newUser = await createUser({
                    email,
                    google_id: profile.id,
                    full_name: profile.displayName,
                    profile_image_url: profile.photos?.[0]?.value,
                    auth_provider: 'google',
                    email_verified: true, // Google emails are verified
                });

                return done(null, newUser);
            } catch (error) {
                return done(error as Error);
            }
        }
    )
);

export default passport;
