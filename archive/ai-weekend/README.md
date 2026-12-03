# The AI Weekend, archived

The owner, 4 December 2026: "remove a weekend from the website, wherever it is, keep it in the archive now. That is
not selling." So the AI Weekend is off the public site and its page is kept here, untouched, to bring back one day.

## What was taken off the site

| Was | Now |
|---|---|
| `src/app/ai-weekend/` (the page and its sign-up form) | `archive/ai-weekend/app/` |
| `src/components/home/WeekendStrip.tsx` (strip at the top of the home page) | `archive/ai-weekend/components/home/` |
| `src/components/home/WeekendFilm.tsx` (its film on the home page) | `archive/ai-weekend/components/home/` |
| `src/components/WeekendFee.tsx` (the fee in the visitor's money) | `archive/ai-weekend/components/` |
| The menu row, the footer link, the sitemap line, the share picture (`og-pages.ts`) and the card on `/students` | removed |
| `/ai-weekend` | sends the visitor to the home page (`next.config.js`, not permanent) |
| `POST /api/weekend/register` | answers 410 "not running at the moment" (`WEEKEND_ARCHIVED`) |

This folder is outside `src/app`, so nothing in it is built or served, and `tsconfig.json` leaves it out.

## What was kept on purpose

- `src/data/ai-weekend.ts`, `src/lib/weekend*.ts`: other code still reads them (the CRM, the payments page).
- The admin centre's AI Weekend page, its registrations, coupons and payments: past records stay readable.
- The payment webhook (`/api/weekend/pay/webhook`): a payment already under way still completes.

## Still mentioning it (not part of the website)

- The "What we do" film says, near its end, "On the last weekend of every month, there is the AI Weekend". Taking the
  line out means cutting the film again (`scripts/show`, skill `gennoor-films`).
- CRM emails and the catalogue that once promoted it (`src/lib/crm/intro-email.ts`, `catalogue-email.ts`,
  `weekend-outreach.ts`, `catalog/`). A link to `/ai-weekend` in an old email now lands on the home page.

## To bring it back

1. `git mv` the files above back to where they were.
2. Put back the menu row (`src/lib/portal-nav.ts`), the footer link (`src/lib/site-config.ts`), the sitemap line, the
   share card, and `<WeekendStrip />` and `<WeekendFilm />` on the home page (see the pull request that archived it).
3. Remove the redirect in `next.config.js` and set `WEEKEND_ARCHIVED = false` in `src/app/api/weekend/register/route.ts`.
