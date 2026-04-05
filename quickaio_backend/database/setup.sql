-- QuickAIO Database Setup Script
-- Run this script to create the database and initial schema

-- Create database (run this as postgres superuser)
-- CREATE DATABASE quickaio_db;

-- Connect to the database
\c quickaio_db;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users table with support for email/password and Google OAuth
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Identity (always required)
    email VARCHAR(255) UNIQUE NOT NULL,
    email_verified BOOLEAN DEFAULT FALSE,

    -- Auth methods (either can be NULL)
    password_hash TEXT,
    google_id VARCHAR(255) UNIQUE,

    -- Profile
    full_name VARCHAR(255),
    profile_image_url TEXT,

    -- Metadata
    auth_provider VARCHAR(20) NOT NULL, -- 'email' or 'google'
    is_active BOOLEAN DEFAULT TRUE,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Ensure at least ONE auth method exists
    CONSTRAINT auth_method_check CHECK (
        password_hash IS NOT NULL OR google_id IS NOT NULL
    )
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id);
CREATE INDEX IF NOT EXISTS idx_users_auth_provider ON users(auth_provider);

-- Insert sample data (optional)
-- INSERT INTO users (email, name) VALUES 
--     ('user1@example.com', 'User One'),
--     ('user2@example.com', 'User Two');

-- Verify the setup
SELECT 'Database setup completed successfully!' as status;
