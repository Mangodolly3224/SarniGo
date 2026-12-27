# SarniGo
Hyperlocal shop discovery and delivery platform for Sarni, Pathakheda and surrounding areas.

## Current onboarding release
- Starts with an empty verified-shop directory (no demo shops or products).
- Shop owners create an account and submit a private shop application.
- Applications remain private until a trusted Vision Developers administrator reviews them.
- Admins verify the shop and individually select submitted items to publish.
- Public users can see only active verified shops and products.
- This release supports shop onboarding and verified directory listings. Checkout, payments, delivery assignment and live order tracking are not enabled.

## Deploy
GitHub Pages deploys the `www/` folder on pushes to `main`. Android builds use the existing signed release workflow.

## Required Firebase setup
The project uses Firebase Authentication (email/password) and Firestore project `sarnigo`.
1. In Firebase Console → Authentication → Sign-in method, enable Email/Password.
2. In Firestore Database → Rules, publish the contents of `firestore.rules`. Until this is done, shop submissions and the directory will not work.
3. In Firebase Authentication, create each Vision Developers staff account.
4. Grant the custom claim `admin: true` to approved staff accounts using a trusted Firebase Admin SDK environment. Never put a service-account key or Admin SDK credentials in this web app or GitHub Pages. Do not let users self-assign this claim.
5. Sign out and back in (or refresh the ID token) after the claim is granted. Admin portal appears only for accounts whose verified ID token contains `admin: true`.

Example trusted one-time/admin provisioning script (run only in a secured server or local admin environment with Firebase Admin SDK credentials):
```js
await getAuth().setCustomUserClaims("FIREBASE_AUTH_UID", { admin: true });
```
Use the Firebase Authentication user UID, not an email or phone number. Preserve any existing custom claims when adding this claim.

## Data collections
- `shopApplications`: private pending/rejected/approved submissions; owner can read their own, admins can review.
- `shops`: verified shop profiles; public read only while `active == true`.
- `products`: approved products; public read only while `active == true`.

## Safety and launch notes
- The client uses Firebase web configuration, which is public by design; Firestore rules are the access-control boundary.
- Do not enable public writes to `shops` or `products`.
- Do not advertise this build as accepting real orders or payments. Those flows are not implemented in this onboarding release.
