# OYO Food Vendor Portal

Front-end for the OYO Food restaurant/vendor portal, built from the AFT PROJECTS mockups.
Connected to the OYO Food API. Screens the API does not cover yet still use sample data (`src/data/mock.ts`).

## API
- The address is `VITE_API_ORIGIN` in `.env`. In development Vite proxies `/api` to it, because the API does not allow other origins (CORS) yet. A production build calls the API directly, so it needs CORS switched on first.
- `src/lib/api.ts` is the client (token refresh, errors), `src/lib/session.ts` keeps the tokens, `src/api/` has one file of TanStack Query hooks per area.
- **Live:** login, sign-up, orders, menu, reviews, promotions, weekly hours, restaurant profile, owner details, bank accounts, today's dashboard figures.
- **Sample data:** dashboard chart and top sellers, balance, withdrawals and transactions, analytics, promotion totals, store open switch, delivery settings, closures, notifications, team, 2FA, password change and reset.

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run build
```

## Stack
React 19 + TypeScript + Vite, Tailwind CSS v4, React Router, Recharts, lucide-react.

## Routes
| Route | Screen |
|---|---|
| `/` | Welcome (English / Yoruba) |
| `/login`, `/forgot-password`, `/check-email`, `/reset-password`, `/reset-success` | Auth & recovery |
| `/signup/account`, `/restaurant`, `/address`, `/verify` | Vendor onboarding in four pages. The last one (documents and bank) can be done later from the portal |
| `/dashboard` | Operations dashboard |
| `/orders` | Order management & kitchen dispatch  |
| `/menu` | Menu & food catalog |
| `/earnings` | Wallet, settlements & payouts |
| `/analytics` | Sales reports |
| `/reviews` | Customer reviews & ratings |
| `/promotions` | Coupons & campaigns |
| `/hours` | Operating hours, delivery radius, closures |
| `/settings` | Profile, alerts, security, staff access |

## Structure
- `src/context/AppContext.tsx`: toasts, language and sample state (store open)
- `src/components/`: UI kit (`ui.tsx`), auth/onboarding layouts, portal sidebar layout
- `src/pages/`: `auth/`, `onboarding/`, `portal/`
