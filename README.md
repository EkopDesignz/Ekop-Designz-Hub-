# Ekop Designz Hub

**Think Tech. Create Impact.**

Official website and platform foundation for Ekop Designz Hub.

## Implemented

- Prototype-inspired responsive homepage with black, cream and lime-green brand direction
- Uploaded brand identity recreated as a scalable SVG asset
- Dedicated About, Services, Academy, Community, Portfolio and Contact pages
- Responsive mobile navigation and accessible skip links
- Reduced-motion support and lightweight scroll reveal effects
- Express server serving the website from `public/`
- `GET /api/health` endpoint with optional PostgreSQL connectivity
- SEO metadata, sitemap and robots.txt
- Environment template and secret-safe Git ignore rules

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

PostgreSQL is optional for the current public website foundation. Set `DATABASE_URL` when database-backed functionality is introduced. Never commit real credentials.

## Scripts

- `npm start` — production server
- `npm run dev` — development server with nodemon

## API

- `GET /api/health` — reports application and optional database status

## Deployment

The repository is prepared for a Node.js web service on Render or Railway. Configure environment variables in the hosting provider dashboard. Install command: `npm install`. Start command: `npm start`.

## Next milestones

1. Review and verify the public pages on a preview deployment
2. Confirm official content, social links, courses, events and approved project case studies
3. Add PostgreSQL schema and secure authentication
4. Build CMS, admin workspace and role-based publishing
5. Add user dashboards, community features and analytics

Do not publish placeholder testimonials, client logos, project claims or performance metrics as verified facts.
