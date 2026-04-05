import pool from '../config/database';

export interface User {
    id: string;
    email: string;
    email_verified: boolean;
    password_hash?: string;
    google_id?: string;
    full_name?: string;
    profile_image_url?: string;
    auth_provider: 'email' | 'google';
    is_active: boolean;
    created_at: Date;
    updated_at: Date;
}

export interface CreateUserData {
    email: string;
    password_hash?: string;
    google_id?: string;
    full_name?: string;
    profile_image_url?: string;
    auth_provider: 'email' | 'google';
    email_verified?: boolean;
}

export const createUser = async (userData: CreateUserData): Promise<User> => {
    const {
        email,
        password_hash,
        google_id,
        full_name,
        profile_image_url,
        auth_provider,
        email_verified = false,
    } = userData;

    const result = await pool.query(
        `INSERT INTO users (
            email, password_hash, google_id, full_name, 
            profile_image_url, auth_provider, email_verified
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [email, password_hash, google_id, full_name, profile_image_url, auth_provider, email_verified]
    );

    return result.rows[0];
};

export const findUserByEmail = async (email: string): Promise<User | null> => {
    const result = await pool.query(
        'SELECT * FROM users WHERE email = $1',
        [email]
    );

    return result.rows[0] || null;
};

export const findUserByGoogleId = async (googleId: string): Promise<User | null> => {
    const result = await pool.query(
        'SELECT * FROM users WHERE google_id = $1',
        [googleId]
    );

    return result.rows[0] || null;
};

export const findUserById = async (id: string): Promise<User | null> => {
    const result = await pool.query(
        'SELECT * FROM users WHERE id = $1',
        [id]
    );

    return result.rows[0] || null;
};

export const updateUser = async (
    id: string,
    updates: Partial<User>
): Promise<User | null> => {
    const allowedUpdates = ['full_name', 'profile_image_url', 'email_verified'];
    const updateFields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    Object.keys(updates).forEach((key) => {
        if (allowedUpdates.includes(key)) {
            updateFields.push(`${key} = $${paramCount}`);
            values.push(updates[key as keyof User]);
            paramCount++;
        }
    });

    if (updateFields.length === 0) {
        return findUserById(id);
    }

    updateFields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
        UPDATE users 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramCount}
        RETURNING *
    `;

    const result = await pool.query(query, values);
    return result.rows[0] || null;
};
