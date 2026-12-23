# Koolath Family Pravasi Kuri

A mobile-friendly Progressive Web App starter for a family-run kuri/chitty ledger.

## Features

- One administrator account; other members are view-only.
- Add members and deactivate members without deleting their financial history.
- Set a different contribution amount for each month (for example, QAR 5,000 in one month and QAR 10,000 in the next).
- Record multiple partial payments for a member in a month.
- Record payment date, amount, month and optional note.
- Shared live data through Firebase Authentication and Cloud Firestore.
- Installable on supported mobile browsers.

## Important: GitHub Pages is only the website host

GitHub can store the source code and optionally host the static PWA. It does **not** provide the shared database or secure member/admin login. This app uses Firebase Authentication and Cloud Firestore for those functions.

Do not put passwords, service-account keys, or private credentials in this repository.

## Configure Firebase

1. Create a Firebase project: https://console.firebase.google.com/
2. Register a Web App and copy its Firebase web configuration into `app.js` (`firebaseConfig`).
3. In Firebase Authentication, enable **Email/Password**.
4. Create a Cloud Firestore database.
5. Create the admin account in Firebase Authentication and copy its UID.
6. Replace `hiEotJCCBCNAS8rKuMLKS0AnMwF3` in `firestore.rules` with the admin UID.
7. Publish the rules to Firestore.
8. In Firestore, create `users/{ADMIN_UID}` with:
   ```json
   { "role": "admin", "active": true }
   ```
9. Create each member's Email/Password account in Firebase Authentication. For each member UID, create `users/{UID}` with:
   ```json
   { "role": "member", "active": true }
   ```
10. To deactivate a member fully, mark the member inactive in the app and disable that user's sign-in account in Firebase Authentication. The member's old payment records remain stored.

## Run locally

Because Firebase authentication and the service worker require a web origin, use a local static server rather than opening `index.html` as a file. For example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploy with Firebase Hosting

Install the Firebase CLI, sign in, select your project, then deploy:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy
```

This publishes Hosting content and Firestore rules configured in `firebase.json`.

## Optional: GitHub Pages

You can enable GitHub Pages from the repository's **Settings → Pages** and select the deployment source. GitHub Pages will host the static frontend, while Firebase remains the authentication and database backend. Use HTTPS.

## Current starter limitations

- Member financial records can be added and members can be deactivated.
- Authentication users are created separately in Firebase Console; an in-app invitation flow is not included.
- Password reset UI, payment edit/delete UI, PDF/Excel exports, and a detailed audit-log screen are not included yet.
- Review and test Firestore security rules with test accounts before entering real financial records.
- The monthly expected amount is active member count multiplied by the amount configured for that month.


## WhatsApp automatic reminders (Qatar time)

The scheduled Firebase Function in `functions/index.js`:
- Runs daily at 20:00 in `Asia/Qatar`, but sends only on the 5th, 7th, 9th, 11th, 13th, etc.
- Reads the contribution amount from `monthlySettings/YYYY-MM`.
- Totals each active member's payments for that month and sends only the remaining balance.
- Skips members who have paid in full, have not opted in, or do not have a valid international phone number.
- Writes a per-member/month/day log to avoid duplicate sends.

### WhatsApp Cloud API setup is still required
Messages will not send until you have a WhatsApp Business Platform / Cloud API sender, production access token, and an approved template.

1. Create an approved WhatsApp template named `koolath_payment_reminder`. Its body must contain five placeholders in this order: `{{1}}` member name, `{{2}}` month, `{{3}}` monthly contribution, `{{4}}` paid so far, `{{5}}` remaining balance.
2. Get the WhatsApp Cloud API Phone Number ID and production access token.
3. Set Firebase secrets (never commit secrets to GitHub):
   ```bash
   firebase functions:secrets:set WA_TOKEN
   firebase functions:secrets:set WA_PHONE_NUMBER_ID
   firebase functions:secrets:set WA_TEMPLATE_NAME
   firebase functions:secrets:set WA_TEMPLATE_LANGUAGE
   ```
   Set the last two to the approved template name and language (e.g. `en`).
4. Install and deploy:
   ```bash
   cd functions
   npm install firebase-admin firebase-functions
   cd ..
   firebase deploy --only functions
   ```

Enter each WhatsApp number in international format (for Qatar: `+974...`). Tick the opt-in box only after the member agrees to receive reminders. Firebase scheduled functions may require a billing-enabled Google Cloud/Firebase plan; check current pricing before deployment.


## Member expected payment date

Each member's Firebase Auth profile document `users/{UID}` must include the matching financial member document ID:
```json
{ "role": "member", "active": true, "memberId": "MEMBER_DOCUMENT_ID" }
```
The member can then save an expected payment date for the selected month in their own portal. The date must be from the 5th through the 15th. If a date is saved, WhatsApp reminder is sent only on that date (if a balance remains). If no date is saved, reminders are sent on the 5th, 7th, 9th, 11th, 13th and 15th at 20:00 Qatar time. Admin payment entry remains the confirmation of actual payment.


## Member self-registration (email verification)

1. In the Admin dashboard, add each member with their name and unique email address. Existing member records must also have an `email` field matching the member's sign-in email (lowercase recommended).
2. Deploy the updated `firestore.rules` to Firebase Console > Firestore Database > Rules and click Publish.
3. Ensure Authentication > Sign-in method > Email/Password is enabled.
4. In the app, a member enters the registered email and a password, then clicks **Create member account**. Firebase sends a verification email. The member verifies it and signs in.
5. On first verified sign-in, the app matches the verified email to exactly one active member record and creates that member's `users/{uid}` profile automatically. No admin-created Auth account is needed.
6. In Firebase Authentication > Settings > Authorized domains, ensure `mhktgi9869-dotcom.github.io` is listed.

Security notes: self-registration is restricted by Firestore rules to a verified email that exactly matches one active member record. Do not remove the admin UID check or allow public writes to members/payments. Every member must have a unique email address.

## Advanced Kuri ledger and loans
- Select October, November, December (or any month) in the month selector and save that month's contribution amount separately.
- Overall Kuri position summarizes all saved monthly settings and payment records.
- Loan records include member, principal, given date, due date, repayments and remaining loan balance.
- Admin can record partial loan repayments using the Record repayment action.
- Firestore `loans` collection rules have been added. Publish the updated `firestore.rules` in Firebase Console.
- Important accounting note: the displayed expected contribution total is an estimate using the current active member count for each month with a saved contribution setting. For exact historical liabilities when members join/leave, a per-month member roster snapshot is required. Cash-in-hand is calculated as contributions collected minus loans issued plus loan repayments; it does not include expenses or withdrawals.

## Updated premium two-page interface
- Statistics is the first page: lifetime collection, estimated expected/pending totals, monthly collection ledger, member-wise payment status and current cash-holder indicator.
- Management & Settings is the second page for administrators: monthly contribution, cash-holder selection, members, payment entry, loans, WhatsApp group reminder and payment history.
- Admins can edit a saved payment's amount/date/note or delete it from **Payment History · Edit / Delete**. These actions update Firestore and recalculate totals automatically.
- Members see the Statistics page and their expected payment date only; management is admin-only.

After replacing the files in GitHub, wait for GitHub Pages to publish and refresh the app with a hard reload (Ctrl+F5). Existing Firestore data is not deleted by this update.
