# ModelsMAGIX - Client Portal & Order Management System

A complete web application for managing client job requests, payments, and deliverables.

## Tech Stack

- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Cloudflare Workers (Hono framework)
- **Database**: Cloudflare D1 (SQLite)
- **Email**: Cloudflare Email Workers / Resend
- **Payments**: LemonSqueezy
- **Hosting**: Cloudflare Pages
- **Auth**: JWT-based authentication

## Project Structure

```
/
├── src/
│   ├── client/              # React frontend
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/           # Page components
│   │   │   ├── public/      # Public website pages
│   │   │   ├── admin/       # Admin portal pages
│   │   │   └── client/      # Client portal pages
│   │   ├── hooks/           # Custom React hooks
│   │   ├── lib/             # Utilities & API client
│   │   └── styles/          # Global styles
│   │
│   └── server/              # Cloudflare Worker backend
│       ├── routes/          # API routes
│       ├── services/        # Business logic
│       ├── middleware/      # Auth, validation, etc.
│       └── db/              # Database queries
│
├── migrations/              # D1 database migrations
├── public/                  # Static assets
├── wrangler.toml           # Cloudflare configuration
└── package.json
```

## Development Phases

### Phase 1: Project Setup & Infrastructure
- [x] Initialize monorepo structure
- [x] Setup Vite + React + TypeScript
- [x] Configure Tailwind CSS
- [x] Setup Cloudflare Workers with Hono
- [x] Configure wrangler.toml for D1 & Pages

### Phase 2: Database Schema & D1 Setup
- [ ] Design complete database schema
- [ ] Create D1 migrations
- [ ] Setup database connection in Worker

### Phase 3: Public Website & Job Request Form
- [ ] Landing page with hero section
- [ ] "Start Your Transformation" CTA
- [ ] Job request modal form
- [ ] Form validation & submission
- [ ] Confirmation message

### Phase 4: Authentication System
- [ ] JWT token generation & validation
- [ ] Admin login page
- [ ] Client login page
- [ ] Password hashing with bcrypt
- [ ] Session management
- [ ] Protected route middleware

### Phase 5: Admin Portal - Request Management
- [ ] Admin dashboard layout
- [ ] Job requests list view
- [ ] Request detail view
- [ ] Approve/Request More Info actions
- [ ] Status update functionality

### Phase 6: Email Notification System
- [ ] Email service integration (Resend/Cloudflare)
- [ ] Email templates
- [ ] Trigger emails on status changes
- [ ] Welcome email with credentials
- [ ] Payment link emails

### Phase 7: LemonSqueezy Payment Integration
- [ ] LemonSqueezy API integration
- [ ] Dynamic checkout link generation
- [ ] Webhook handler for payment events
- [ ] Payment status tracking

### Phase 8: Client Portal Dashboard
- [ ] Client dashboard layout
- [ ] Order overview card
- [ ] Project stages timeline
- [ ] Messages section
- [ ] File downloads area

### Phase 9: Order Workflow & Deliverables
- [ ] Order timeline/stages management
- [ ] File upload for deliverables
- [ ] Draft review workflow
- [ ] Final delivery notifications
- [ ] Order completion

### Phase 10: Testing & Deployment
- [ ] API endpoint testing
- [ ] Frontend component testing
- [ ] End-to-end flow testing
- [ ] Production deployment
- [ ] Environment configuration

## Database Schema Overview

### Tables
- `users` - Admin and client accounts
- `orders` - Job requests/orders
- `order_messages` - Communication between admin/client
- `order_files` - Uploaded files (references, deliverables)
- `order_status_history` - Audit trail of status changes
- `payments` - Payment records from LemonSqueezy

## Order Status Flow

```
PENDING_REVIEW → AWAITING_CLIENT_INFO → APPROVED → AWAITING_PAYMENT → IN_PRODUCTION → REVIEWING_DRAFTS → FINAL_DELIVERY → COMPLETED
```

## Environment Variables

```env
# Database
DATABASE_URL=

# Auth
JWT_SECRET=
ADMIN_EMAIL=
ADMIN_PASSWORD_HASH=

# LemonSqueezy
LEMONSQUEEZY_API_KEY=
LEMONSQUEEZY_STORE_ID=
LEMONSQUEEZY_WEBHOOK_SECRET=

# Email
RESEND_API_KEY=
FROM_EMAIL=

# App
APP_URL=https://modelsmagix.com
```

## Getting Started

```bash
# Install dependencies
npm install

# Run database migrations
npm run db:migrate

# Start development server
npm run dev

# Deploy to Cloudflare
npm run deploy
```

## License

Proprietary - ModelsMAGIX


---

**Last Updated**: Testing GitHub Actions automatic deployment - December 6, 2025
