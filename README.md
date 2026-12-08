# Ekop Designz Hub

**Think Tech. Create Impact.**

Official website and platform foundation for Ekop Designz Hub.

## Current implementation

- Responsive public homepage based on the supplied prototype direction
- Official black-and-cream logo asset with a lime-green digital interface accent
- Mobile navigation, accessible skip link and reduced-motion support
- Express server serving the static website
- `GET /api/health` endpoint
- Optional PostgreSQL connectivity, enabled only when `DATABASE_URL` is configured
- Environment variable template and secret-safe Git ignore rules

## Local development

Requirements: Node.js 18 or newer.

```bash
git clone https://github.com/EkopDesignz/Ekop-Designz-Hub-.git
cd Ekop-Designz-Hub-
npm install
cp .env.example .env
npm run dev
```

Visit http://localhost:3000.

PostgreSQL is optional for this initial website milestone. Set `DATABASE_URL` when database-backed functionality is introduced. Never commit real credentials.

## Scripts

- `npm start` — production server
- `npm run dev` — development server with nodemon

## API

- `GET /api/health` — reports application and optional database status

## Deployment

Deploy as a Node.js web service on Render or Railway. Set environment variables in the hosting provider dashboard. Use `npm install` for installation and `npm start` for the start command.

## Roadmap

1. Public website and responsive design system
2. Dedicated About, Services, Products, Academy, Community, Events, Portfolio, Insights and Careers pages
3. Secure authentication and user profiles
4. PostgreSQL-backed content management and admin workspace
5. Role-based permissions, analytics and publishing workflows
6. Payments, learning journeys and community features

Do not publish placeholder testimonials, client logos, project claims or performance metrics as verified facts.
