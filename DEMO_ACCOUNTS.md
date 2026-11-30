# StayOS – demo accounts

Everything below is created by the demo seed. Nothing here is real customer data.

## Load the demo data

```bash
cd server
npm run seed              # builds the demo property and every account below (safe to re-run)
npm run seed -- --force   # wipes ONLY the demo property and *@stayos.demo accounts, then rebuilds
```

Then start the app (`npm run dev` in `server` and in `client`) and open **http://localhost:5173/login**.

**Password for every demo account except the platform admin: `Demo@12345`**

**Security notes**
- The platform admin demo account exists only if you set `DEMO_ADMIN_PASSWORD` when seeding (`DEMO_ADMIN_PASSWORD='something-long' npm run seed`). It never uses the shared password, because anyone who reads this file knows that one.
- On a production server (`NODE_ENV=production`) every `*@stayos.demo` account is refused unless you set `ALLOW_DEMO_ACCOUNTS=true`. Turn that on only for a demo, and turn it off again afterwards. Never seed a database that holds real customers.

## Accounts

| Role | Name | Email | What to show |
|---|---|---|---|
| Platform admin (super admin) | Heramb (Platform Admin) | `admin@stayos.demo` (password is your own `DEMO_ADMIN_PASSWORD`, not the shared one) | Sees every owner and every PG, plan status, revenue; can extend or suspend an owner; can open any property. Lands on **/admin**. |
| Owner | Priya Owner | `owner@stayos.demo` | Full control of **Sunrise PG** (Bengaluru): dashboard, 25 rooms / 100 beds, 33 residents, rent, refunds, expenses, reports, staff. On a paid plan for a year. |
| Warden | Anita Warden | `warden1@stayos.demo` | Day-to-day operations: residents, rent, payments, complaints. |
| Warden (limited) | Rahul Warden | `warden2@stayos.demo` | Residents and complaints only. **No payment access**, to show per-person permissions. |
| Maintenance | Imran Maintenance | `maint1@stayos.demo` | Sees only complaints assigned to them ("My tasks"). |
| Maintenance | Lakshmi Maintenance | `maint2@stayos.demo` | Same, a second assignee. |
| Maintenance | Joseph Maintenance | `maint3@stayos.demo` | Same, a third assignee. |
| Security guard | Ganesh Security | `guard1@stayos.demo` | Gate log only: approved leaves and late entries, with **Out** / **In** buttons. Sees nothing else. |
| Student | Aarav Sharma | `student1@stayos.demo` | Student portal: rent due, pay online (Razorpay), receipts, complaints, profile. |
| Student | Vivaan Reddy | `student2@stayos.demo` | Same, second resident. |
| Student | Aditya Nair | `student3@stayos.demo` | Same, third resident. |

The other 30 residents have no login; they appear in the owner's and wardens' Residents list.

## Suggested demo flow (about 10 minutes)

1. **Owner** (`owner@stayos.demo`): dashboard, then Properties → Sunrise PG → Rooms and Beds, Residents, Rent, Reports.
2. Properties → Sunrise PG → **Staff** tab: Invite by email, **Invite student**, and send the link on WhatsApp/SMS.
3. **Warden** (`warden2@stayos.demo`): note there is no Rent or Reports menu, because the owner did not grant it.
4. **Maintenance** (`maint1@stayos.demo`): only assigned tasks.
5. **Student** (`student1@stayos.demo`): home screen, Rent → Pay online (Razorpay test mode), Complaints.
6. **Leave & late entry:** as the student open **Leave**, send a late-entry request. The warden and owner are emailed an approve link (in development the email is printed in the server console). Open the link (no sign-in) and approve. Then sign in as `guard1@stayos.demo` and mark the student **In**.
7. **Super admin** (`admin@stayos.demo`): /admin owners table, extend a plan, open any PG.

## Razorpay in the demo

Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (test keys) in `server/.env`. In test mode use UPI id `success@razorpay`, or card `4111 1111 1111 1111` with any future expiry and any CVV.

## Your own super admin login

`suryawanshiheramb11@gmail.com` becomes super admin automatically after the address is verified. Set `SUPER_ADMIN_EMAILS=suryawanshiheramb11@gmail.com` in `server/.env`, then sign in with Google (verified) or register and verify the email. If the account already exists, run `npm run make-superadmin -- suryawanshiheramb11@gmail.com` in `server`.
