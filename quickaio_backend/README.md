# QuickAIO Backend

A Node.js + Express.js + TypeScript + PostgreSQL backend API.

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- npm or yarn

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   - Copy `.env.example` to `.env`
   - Update the database credentials in `.env`
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and set your PostgreSQL credentials:
   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=quickaio_db
   DB_USER=postgres
   DB_PASSWORD=your_actual_password
   ```

3. **Set up PostgreSQL database:**
   
   **Option A: Using psql command line**
   ```bash
   # Create the database
   psql -U postgres -c "CREATE DATABASE quickaio_db;"
   
   # Run the setup script (optional - creates example tables)
   psql -U postgres -d quickaio_db -f database/setup.sql
   ```
   
   **Option B: Using pgAdmin or another GUI tool**
   - Connect to your PostgreSQL server
   - Create a new database named `quickaio_db`
   - Optionally run the SQL script in `database/setup.sql`

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   
   The server will start on `http://localhost:5000`

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm start` - Start production server
- `npm run typecheck` - Check TypeScript types

## API Endpoints

- `GET /` - API information
- `GET /api/hello` - Hello World endpoint with database connection test
- `GET /api/health` - Health check endpoint

## Project Structure

```
quickaio_backend/
├── src/
│   ├── config/
│   │   └── database.ts      # PostgreSQL connection pool
│   ├── routes/
│   │   └── index.ts         # API routes
│   └── index.ts             # Main application entry point
├── database/
│   └── setup.sql            # Database setup script
├── dist/                    # Compiled JavaScript (generated)
├── .env                     # Environment variables (create from .env.example)
├── .env.example             # Environment variables template
├── package.json
├── tsconfig.json
└── nodemon.json
```

## Environment Variables

- `PORT` - Server port (default: 5000)
- `NODE_ENV` - Environment (development/production)
- `DB_HOST` - PostgreSQL host
- `DB_PORT` - PostgreSQL port
- `DB_NAME` - Database name
- `DB_USER` - Database user
- `DB_PASSWORD` - Database password
