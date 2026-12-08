Dhansampatti Finance
A role-based loan lead and channel partner management portal with pipeline tracking, KYC validation, and activity timelines.


1. What You Are Building

Dhansampatti Finance is a web portal where admins, channel partners manage loan applications from creation to disbursal. Users sign in with role-based credentials, track leads across loan stages, log comments with status updates, and manage partner profiles with KYC and banking details.

Roles and Permissions

Admin: Full access to all leads, all comments, dashboard metrics, own profile, and user management for both channel partners and users.
Users: access to all leads created by self or leads under the assigned channel partners, all comments of their leads, dashboard metrics, own profile, and can see channel partners assigned to or created by them.
Channel Partner: Access restricted strictly to own assigned leads, lead timelines, own dashboard metrics, and own profile.

Recommended Stack: Next.js App Router, React, TypeScript, Tailwind CSS, PostgreSQL, bcryptjs, and jose for JWT cookies.

UI Direction: Build a minimal, clean, production-ready interface with generous whitespace, subtle borders, neutral slate surfaces, a single primary blue accent, and semantic status pills. Every screen must have real loading skeletons, empty states, error handling, toast notifications, and responsive layouts for mobile and desktop.


2. Core Requirements

Auth and RBAC
- Email and password login, logout, and automatic session redirect at the root route.
- Hash passwords with bcrypt using cost 12, and never store or expose plaintext passwords.
- Issue an 8-hour HS256 JWT stored in an HttpOnly, SameSite Lax cookie named ds_session.
- Guard all dashboard routes and API handlers server-side. Channel partners hitting admin routes are redirected or rejected with 403, and unauthenticated users are sent to login or receive 401.
- Enforce ownership on every lead read, update, delete, and comment request so channel partners can access only leads assigned to their user ID.

Data Model
- Roles: id, role name (admin, user, channel_partner).
- Users: id, name, email, password hash, role id, gender, mobile number, date of birth, PAN card, Aadhaar number, bank name, account number, IFSC code, office email, office address, pin code, residential address, and created timestamp.
- Loan Types: id and loan type name (Personal Loan, Home Loan, Loan Against Property (LAP), Business Loan, Car Loan).
- Lead Statuses: id, status name, stage order, and terminal flag (Lead Created at stage 1, Login at stage 2, Sanction at stage 3, Disbursal at stage 4, Legal & Technical at stage 5, Transaction at stage 6, PDD Clearance at stage 7, Rejected at stage 99 as terminal).
- Leads: id, full name, phone (unique), date of birth, status id, loan number, loan type id, assigned channel partner id, created by user id, loan amount, bank name, login date, sanction date, disbursal date, transaction date, company, occupation (salaried or self_employed), salary, turnover, location, remark, created timestamp, and auto-updated timestamp.
- Lead Comments: id, lead id, user id, comment text, new status id (recorded when status changes), and created timestamp.

Lead Pipeline and Business Rules
- Phone numbers on leads must be unique. Duplicate phone updates must return 409.
- Conditional statuses: Legal & Technical, Transaction, and PDD Clearance are available only when the loan type is Home Loan or Loan Against Property (LAP).
- Stage-gated fields: Loan number is hidden and stored as null when stage order is 1 or below. Login date applies at stage 2 and above, sanction date at stage 3 and above, disbursal date at stage 4 and above, and transaction date at stage 6 and above for property loans only.
- Income fields by occupation: Salaried applicants capture monthly salary, self-employed applicants capture annual turnover, and switching occupation clears the inactive field.
- Posting a timeline comment with a different status atomically logs the comment, records the new status on the comment, and updates the lead status. Empty submissions with no comment and no status change return 400.

Partner KYC, Banking and Validation Rules
- Mobile numbers must be 10-digit Indian numbers starting with 6 through 9.
- Date of birth on leads and partners must belong to someone at least 18 years old.
- Loan amount must be a positive number greater than zero.
- PAN card must match 5 uppercase letters, 4 digits, and 1 uppercase letter, with live valid or warning feedback in the user form.
- Aadhaar number must be 12 digits, IFSC code must match 4 uppercase letters followed by zero and 6 alphanumeric characters, and pin code must be 6 digits.
- Bank selection uses a sorted list of 193 Indian banks, housing finance companies, and NBFCs.
- Deleting a channel partner with assigned leads must be blocked with 409.

Seed Data
- Seed the three roles, five loan types, eight lead statuses, and a default super admin user.


3. API Surface

Method | Path | Role | Notes
POST | /api/auth/login | public | Verifies credentials, sets ds_session cookie, returns role and name
POST | /api/auth/logout | public | Clears ds_session cookie
GET | /api/meta | public | Returns loan types and lead statuses ordered by stage
GET | /api/stats | auth | Returns dashboard KPI counts scoped by admin or channel partner role
GET | /api/leads | auth | Search by name or phone, filter by status, loan type, or partner, paginated at 20 per page
POST | /api/leads | auth | Validates required fields, creates lead, restricts partner assignment to self for CPs
GET | /api/leads/:id | auth | Returns single lead with status, loan type, partner, and creator details
PATCH | /api/leads/:id | auth | Updates lead, validates positive loan amount and unique phone (409 on duplicate)
DELETE | /api/leads/:id | auth | Deletes lead after ownership check
GET | /api/leads/:id/comments | auth | Returns lead comments and status changes ordered newest first
POST | /api/leads/:id/comments | auth | Adds comment and updates lead status if changed
GET | /api/users/channel-partners | admin, platform_admin | Lists managed users with lead counts; platform admin sees channel partners only
POST | /api/users/channel-partners | admin, platform_admin | Creates partner or platform admin; only admin can create platform admin
PATCH | /api/users/channel-partners/:id | admin, platform_admin | Updates user details and optional password
DELETE | /api/users/channel-partners/:id | admin, platform_admin | Deletes user; returns 409 if active leads exist
PATCH | /api/users/profile | auth | Updates current user name, email, optional password, gender, address, PAN, and office email


4. Pages, Tables and Forms

Navigation Shell
- Sticky top bar with brand logo, role-based links (Users, Leads dropdown for All Leads and My Leads, Comments dropdown for All Comments and My Comments for admins; All Leads for channel partners), avatar dropdown (Profile and Logout), logout confirmation modal, and a mobile slide-over drawer.

Login (/login)
- Split-screen layout with a branding panel on the left and a sign-in card on the right containing email, password with show/hide toggle, error alert, loading spinner, and role-based redirect after login.

Admin and Partner Dashboards (/dashboard/admin and /dashboard/cp)
- Hero greeting banner, four KPI cards (Admin: Total Leads, Channel Partners, Sanctioned, Disbursed; Channel Partner: Total Leads, Leads Created, Sanctioned, Disbursed), and quick action links to Leads and Users.

Leads Management (/dashboard/admin/leads, /dashboard/admin/my-leads, /dashboard/cp/leads)
- Toolbar with name or phone search, loan type filter, channel partner filter (admins only), and Add Lead button.
- Desktop table with columns for Name, Phone, Loan Type, Loan Number, Channel Partner (admins only), Added Date, Status badge, and Edit or Delete actions; mobile view renders clean stacked cards; pagination shows 20 leads per page.
- Add and Edit Lead Modal Form with full name, phone, date of birth, loan type, loan amount, bank name, lead status, conditional loan number and milestone dates, company, location, occupation, conditional salary or turnover, and channel partner selector (admins only).

Lead Details and Timeline (/dashboard/admin/leads/:id and /dashboard/cp/leads/:id)
- Summary card with applicant name, status badge, quick actions (Call, WhatsApp, Assign to Me, Edit, Delete), detail grid (phone, location, owner, assigned partner, loan type and amount, company, notes with salary or turnover, created and last edited timestamps).
- Activity section with a comment textarea, property-aware status dropdown, Post button, and reverse-chronological feed of comments and status-change pills.

Users Management (/dashboard/admin/users)
- Toolbar with Add User button, desktop table with columns for Name, Email, Mobile, Gender, Office Email, PAN Card, Leads Count, Joined Date, and Edit or Delete actions, plus mobile cards and delete confirmation modal.
- Add and Edit User Modal Form with role selector (admin only), basic info (name, login email, password with toggle), and partner-only sections for gender, mobile, date of birth, KYC (PAN and Aadhaar), banking (bank name, account number, IFSC, office email), and address (office address, pin code, residential address).

Comments Feeds (/dashboard/admin/all-comments and /dashboard/admin/my-comments)
- Global feed of the latest 100 comments with a status filter dropdown on All Comments, and a personal feed on My Comments, each entry showing author, linked lead name, timestamp, comment text, and status badge if changed.

Profile Pages (/dashboard/admin/profile and /dashboard/cp/profile)
- Avatar summary card with initials, role badge, and member-since date beside an account details card displaying name, email, office email (CP only), gender, address, PAN card, and an Edit Profile modal to update details or change password.
