# GAEL TECH — Referral Website Starter

A responsive Firebase-based referral website starter for the DRC.

## Included
- Responsive landing page and branded user dashboard
- Email/password registration and login
- Referral codes and referral link sharing
- Balance and referral history display
- Withdrawal request form with Orange Money, Airtel Money, and M-Pesa
- Admin review dashboard (admin access requires a secure Firebase custom claim)
- Firestore security rules and Cloud Functions

## Important status
This is a deployable starter project, **not a live website**. It is not connected to a Firebase project, domain, hosting account, or mobile-money provider yet. It does not send money automatically. Withdrawal requests are recorded for an authorized administrator to review and pay manually through an approved provider arrangement.

Before any real-money launch, have a responsible adult/business operator oversee the service, confirm DRC legal and tax requirements, obtain any required provider/merchant agreements, publish clear terms and privacy notices, and test the system. Never collect users' mobile-money PINs, passwords, or OTPs.

## Setup
1. Install Node.js (LTS), Firebase CLI, and Flutter is not required.
2. Create a Firebase project at https://console.firebase.google.com.
3. In the project, enable **Authentication → Email/Password**, create a Firestore database, and enable **Cloud Functions** and **Hosting**.
4. Install dependencies:
   ```bash
   cd functions
   npm install
   ```
5. Edit `public/firebase-config.js` and paste the web app config from Firebase Project Settings. Do not put service-account keys in browser files.
6. From the project root:
   ```bash
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,functions,hosting
   ```
7. Assign the administrator custom claim from a trusted, secure computer:
   - Create a service-account key in Firebase/Google Cloud only as the project owner.
   - Keep it private; never send it to anyone or commit it to Git.
   - Set `GOOGLE_APPLICATION_CREDENTIALS` to its local path.
   - Run:
     ```bash
     cd functions
     npm run set-admin -- admin-email@example.com
     ```
   - Sign out and back in to refresh the admin claim.

## Configure reward values
The server currently uses a **500 FC example reward** for a verified referral and a **5,000 FC example minimum withdrawal**. Change these constants in `functions/index.js` before launch, after deciding a sustainable reward budget.

## Branding/contact
- Brand: GAEL TECH
- Support email: gaelmpango080@gmail.com
- Support phone/WhatsApp: the support number supplied by the project owner (configured in `public/app-config.js`).

## Payment methods
Users can select Orange Money, Airtel Money, or M-Pesa. They enter the recipient name and phone number when requesting a withdrawal. Admin review does not itself transfer funds.
