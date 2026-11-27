# Ajike Adun Food Mart

## Administrator authentication

The admin area uses Node.js 20 or later, Express, SQLite (`better-sqlite3`), Node's scrypt password hashing, and server-side sessions. The only administrator role is `admin`; the server checks that role on every `/admin` page and `/api/admin/*` request. There is no public account registration or role assignment.

On a new deployment, install dependencies and create the first administrator from an interactive terminal. Password input is hidden and the password is stored as a scrypt hash:

```text
npm install
npm run build
npm run admin:create
npm start
```

To replace an administrator's password, run `npm run admin:reset` in the same project environment. Enter the administrator email and type the new password twice; hidden input is expected. Existing sessions for that administrator are revoked.

The dashboard is available at `/admin`; the sign-in page is `/admin/login`. Sessions expire after eight hours and use an HTTP-only, SameSite=Strict cookie that is Secure in production. Admin mutations also require a CSRF token and same-origin request. In production, set `NODE_ENV=production` and `APP_ORIGIN` to the exact public HTTPS origin (for example `https://shop.example.com`). Set `TRUST_PROXY=1` only when the app is behind a trusted reverse proxy. Set `AJIKE_DATABASE` to a persistent SQLite file path when the default `data/ajike.sqlite` location is not persistent.

## Deploying on Render

The root `render.yaml` defines a Node web service that serves the storefront, admin login, and API from one origin. It uses a Frankfurt region, a small paid service plan, and a 1 GB persistent disk for the SQLite database and uploaded receipts. At current listed rates, the plan and disk total about $7.25/month before bandwidth overages; review current [Render pricing](https://render.com/pricing) before deploying.

1. Commit and push the project to GitHub. Ensure `js/data/catalog.js` is included; the `.gitignore` exception allows it to be committed.
2. In Render, choose **New → Blueprint**, connect the GitHub repository, and select the branch containing `render.yaml`.
3. Review the service and disk costs, then apply the Blueprint.
4. After the first deploy succeeds, open the service Shell and run `npm run admin:create` to create the administrator account.
5. Open the Render service URL. Sign in at `/admin/login`.

Render's `RENDER_EXTERNAL_URL` is used as the production origin by default. If using a custom domain, set `APP_ORIGIN` to that exact HTTPS origin in the Render environment settings. The `APP_ORIGIN` setting takes precedence.

The public storefront reads its catalog from the server. Admin product changes and order-status updates are persisted in SQLite and require an authenticated admin session plus a CSRF token. Customer orders are created by the public checkout endpoint; prices are recalculated from the server catalog. If browser-local products or orders from the previous version are detected, an administrator can explicitly import them from the dashboard.

Administrators can add, edit, activate, feature, and delete storefront announcements in the Promotions dashboard tab. Active announcements rotate on the homepage; the featured announcement appears first. Uploaded images and announcement details are stored in SQLite, and open storefronts refresh announcement data automatically.

## Bank transfers and receipt review

Set the receiving account in the authenticated dashboard under **Bank Transfer**. Customers can copy the account number at checkout, enter the name on the sending account, and upload a JPEG or PNG receipt (up to 5 MB) with their order. The sending account name is shown to administrators alongside the order and receipt for payment review. Receipts are stored outside the public asset folders in `data/receipts` by default; set `AJIKE_RECEIPTS` to a persistent private directory when deploying. Only authenticated administrators can view a receipt. Orders stay at **Pending review** until an administrator confirms or rejects the payment, and delivery status cannot be advanced before confirmation.

Product stock is shared across its sizes. Customers see **Sold out** when stock reaches zero, and sold-out products cannot be added to orders. Stock is deducted only when an administrator confirms payment; if several pending orders compete for the last items, confirmation fails when there is no longer enough stock.

WhatsApp order updates are sent only for orders whose customers previously opted in; checkout no longer offers WhatsApp opt-in for new orders. Payment receipts are stored privately for administrator review and are not sent to WhatsApp. Nigerian local numbers such as `08031234567` are converted to international format for WhatsApp.

To send opted-in customer order updates through WhatsApp Cloud API, configure these environment variables on the server (never in browser code):

```text
WHATSAPP_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_API_VERSION=v23.0
WHATSAPP_CUSTOMER_TEMPLATE_NAME
WHATSAPP_CUSTOMER_TEMPLATE_LANGUAGE=en_US
```

The customer template should be an approved utility template with four text body parameters, in this order: customer name, order reference, update message, and order total. Previously opted-in customers may still receive updates for those orders. WhatsApp notification status and retry controls are not shown in the admin dashboard. Keep the access token secret and rotate it if exposed.
