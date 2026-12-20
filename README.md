# KisanMitra

[Website listed on GitHub](https://kisanmitra-lyart.vercel.app/)

KisanMitra is a marketplace for agricultural producers, buyers, and service providers. Browse listings, negotiate offers, track orders, and chat with other users.

## Features

- Listings for produce, equipment, inputs, and services
- Search, filters, and paginated marketplace results
- Offers, counteroffers, and order tracking
- Real-time chat through Socket.IO
- Reviews, ratings, dashboards, and admin pages
- English, Hindi, and Marathi interfaces

## Project structure

```text
KisanMitra/
├── src/                 # React frontend
├── public/              # Static assets and translations
├── server/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   └── tests/
├── package.json         # Frontend dependencies and commands
└── vercel.json          # Frontend route rewrites
```

## Run locally

Clone the repository and install the dependencies in both directories.

```bash
git clone https://github.com/keshavdhoot77/kisanmitra.git
cd kisanmitra
npm ci
cd server
npm ci
```

Use the included environment examples for local settings. Start the backend with `npm run dev` in `server/`, then run `npm run dev` from the repository root. The frontend defaults to [localhost:5173](http://localhost:5173) and the API to [localhost:5000](http://localhost:5000).

## Build and test

```bash
npm run build
cd server
npm test
```

The API tests use Jest and Supertest and mock database access. Listing and order results support `page` and `limit` query parameters. Offer acceptance uses MongoDB transactions, which require a replica set. The local in-memory fallback starts a single-node replica set.

Media uploads use Cloudinary when `CLOUDINARY_URL` is available. Otherwise the server uses `server/uploads` and warns in production. Local files may disappear on redeploy.

## Deployment

The frontend is a Vite project at the repository root. On Vercel, use `npm run build` and the `dist` output directory. Set `VITE_API_BASE_URL` to the public API base URL ending in `/api`.

On Render, use `server` as the root directory, `npm ci` as the build command, and `npm start` as the start command.

## Market prices

Market price references include sample data. They should not be treated as live market prices.
