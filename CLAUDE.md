# forms-site (public customer forms)

Customer-facing forms opened from links in emails. React 19 + Vite + TypeScript + MUI 7 + react-router 7. Each route talks to public endpoints of `backend/`. Not restructured: files are exactly as uploaded.

## Run

- `npm install`, copy `.env.example` to `.env`, `npm run dev`, `npm run build` (runs `tsc -b` then `vite build`), `npm run lint`.
- Env: `VITE_API_URL` must END with `/api` (calls look like `${API_URL}/internal/submit-kyc`, which is `/api/internal/submit-kyc` on the backend; admin-frontend's `VITE_API_URL` is the opposite and has no `/api`). `VITE_GOOGLE_MAPS_BROWSER_KEY` is for the address picker.

## Routes (`src/App.tsx`)

| Route | Page | Backend area |
|---|---|---|
| `/rgsl/:zohoId/:formId` | `pages/KycForm` | `/api/internal/customer/:zohoId`, `/api/internal/submit-kyc`, `/api/options/system-settings` |
| `/messiah-freight/:zohoId/:formId` | `pages/KycFormMf` | same |
| `/cas/:zohoId/:formId` | `pages/KycFormCas` | same |
| `/booking-confirmation/:formId/:type` | `pages/BookingConfirmationForm` | `/api/booking`, `/api/booking/verify-otp`, `/api/address/*` |
| `/sign/:token` | `pages/SignDocuments` | `/api/signing/public/:token` |
| `/invoice-payment/:invoiceId` | `pages/InvoicePaymentForm` | `/api/invoices/:id` (N-Genius) |
| `/request-delivery/:itemRef` | `pages/DeliveryRequestPage` | `/api/deliveries` |
| `/purchase-storage/:itemRef` | `pages/StoragePurchaseForm` | `/api/storage` |
| `/drop-off-request/:itemRef` | `pages/DropOffForm` | `/api/drop-off` |
| `/unauthorized`, `*` | `pages/Unauthorized`, `pages/NotFound` | none |

The admin portal builds these links (`VITE_FORM_URL` there) and the backend puts them in emails (`FORM_BASE_URL`). Keep route shapes in sync with both.

## Layout

```
src/App.tsx                  routes
src/main.tsx, index.css
src/pages/                   one file per route (KYC x3, BookingConfirmationForm, SignDocuments, InvoicePaymentForm, DeliveryRequestPage, StoragePurchaseForm, DropOffForm, NotFound, Unauthorized)
src/components/              AddressPicker (Google Maps), PortalLayout
src/hooks/                   useBookingOrder, useInvoicePayment, useKycCustomer (not used by any page)
src/documents/               bookingConfirmationGenerator.ts
src/constants/               invoiceContent.ts
```

## Gotchas

- The three KYC forms (`KycForm`, `KycFormMf`, `KycFormCas`) are about 1,100 lines each and mostly duplicate each other. A fix in one usually needs the same fix in the other two. Merging them into one parameterized form is the obvious cleanup.
- `BookingConfirmationForm` (~1.4k lines) and `SignDocuments` (~1.4k lines) are the largest pages.
- `bookingConfirmationGenerator.ts` builds the booking confirmation document client-side; the backend also builds one (`backend/src/services/documents/bookingConfirmationDoc.js`). Keep the two in sync.
- `src/hooks/useKycCustomer.ts` is not imported by any page.
