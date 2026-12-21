# LeaveFlow Frontend

React + TypeScript single-page application for LeaveFlow. Built with Vite, React Router, TanStack Query, Axios, Recharts, and Lucide icons. This frontend is aligned with the backend included in the uploaded LeaveFlow project archive.

## Requirements

- Node.js 22.12+ recommended
- npm 10+
- LeaveFlow Spring Boot API running locally or deployed

## Run locally

1. Open a terminal in this folder.
2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env` and configure the API base URL:

   ```env
   VITE_API_BASE_URL=http://localhost:8080/api
   ```

4. Start the Vite development server:

   ```bash
   npm run dev
   ```

5. Open `http://localhost:5173`.

## Backend API contract used by this frontend

The frontend uses the paginated response returned by the backend `PageDto<T>`:

```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0,
  "first": true,
  "last": true
}
```

The backend accepts `page` starting at `0`, defaults `size` to `20`, and limits `size` to `100`. The frontend offers page sizes of 10, 20, 50, and 100. The backend currently controls sorting; the frontend does not send unsupported `sort` parameters.

### Authentication

- `POST /auth/login` — `{ email, password }`, returns `accessToken`, `tokenType`, and `user`.
- `GET /auth/me` — returns the authenticated user's profile.
- `PUT /auth/password` — Employees and Managers can update their own password with `{ currentPassword, newPassword }`. The current password is verified, and the new password must be 8–72 characters.

### Employee endpoints

- `GET /leave/types?page=0&size=100`
- `GET /leave/balances?page=0&size=100`
- `POST /leave/requests` — `{ leaveTypeId, startDate, endDate, halfDay, reason }`
- `GET /leave/requests/me` — supports `status`, `leaveTypeId`, `fromDate`, `toDate`, `search`, `page`, and `size`. Omit `status` to retrieve all statuses.
- `PUT /leave/requests/{id}/cancel` — cancels the authenticated user's pending request.

### Manager endpoints

- `GET /manager/departments` — returns department options for filters.
- `GET /manager/team` — supports `search`, `department`, `page`, and `size`; the backend scopes results to the authenticated manager.
- `GET /manager/requests` — supports `status`, `leaveTypeId`, `department`, `fromDate`, `toDate`, `search`, `page`, and `size`; the backend scopes results to the authenticated manager's assigned employees.
- `PUT /manager/requests/{id}/approve` — `{ comment }`.
- `PUT /manager/requests/{id}/reject` — `{ comment }`; the backend requires a nonblank comment.

### Administrator endpoints

- `GET /admin/employees` — supports `role` (`EMPLOYEE` or `MANAGER`), `department`, `search`, `page`, and `size`. The backend intentionally excludes ADMIN accounts from this directory endpoint.
- `POST /admin/employees` — creates an Employee or Manager account with a department, optional manager, and initial password.
- `PUT /admin/employees/{id}` — updates a user's profile; the password is optional. Admins cannot change an existing Admin's role, and Employees or Managers cannot be promoted to Admin.
- `DELETE /admin/employees/{id}` — deactivates the account and deletes that user's leave balances and submitted leave requests. Admins cannot deactivate their own account.
- `GET /admin/admin-users` — returns the separate searchable, paginated Admin directory.
- `GET /admin/departments`, `POST /admin/departments`, `PUT /admin/departments/{id}`, and `DELETE /admin/departments/{id}` — list and manage departments. Deletion is rejected while any user is assigned to the department.
- `GET /admin/requests` — supports `status`, `leaveTypeId`, `department`, `fromDate`, `toDate`, `search`, `page`, and `size`.
- `GET /admin/summary` — returns aggregate employee, manager, pending, approved, and rejected totals.
- `PUT /admin/requests/{id}/approve` — `{ comment }`.
- `PUT /admin/requests/{id}/reject` — `{ comment }`; the backend requires a nonblank comment.

All protected calls use the JWT bearer token returned by `/auth/login`. Manager team and request scoping is enforced by the backend; frontend filtering is not used as a security boundary.
New Employee and Manager accounts receive initial leave balances of 4 Emergency Leave days, 10 Sick Leave days, and 10 Vacation Leave days. Admin accounts do not receive employee leave balances.

## Large-data behavior

- Directory and request pages retrieve one server-side page at a time.
- Search text is debounced before an API request is sent.
- Search, department, role, status, leave type, and date filters are sent to the backend where supported.
- The UI never downloads the full employee directory or all leave requests to paginate in the browser.
- Dashboard list widgets request only a small number of recent records.
- Dashboard graphs use the aggregate status counts, the admin summary, and the employee's paginated leave balances. The frontend no longer presents trend/department statistics calculated from only the first 50 rows. Those charts require dedicated aggregate backend endpoints.
- TanStack Query caches server state, keeps previous page data while loading a new page, and avoids retrying non-transient 4xx responses.

## Demo accounts

All sample users use `LeaveFlow123!` as the password (provided the backend seeder has initialized these accounts):

- Employee: `employee@leaveflow.local`
- Manager: `manager@leaveflow.local`
- HR Manager: `hrmanager@leaveflow.local`
- Admin: `admin@leaveflow.local`

## Build and validation

```bash
npm run typecheck
npm run build
npm run preview
```

The production build is written to `dist/`.

## Deploy to Vercel using GitHub

1. Push this frontend folder to a dedicated GitHub repository.
2. Import the repository into Vercel and select the Vite framework preset.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Set `VITE_API_BASE_URL` to the deployed backend URL, for example `https://YOUR-LEAVEFLOW-API.onrender.com/api`.
6. Configure the backend `CORS_ALLOWED_ORIGINS` environment variable to include your exact deployed Vercel origin.
7. Deploy. The included `vercel.json` rewrite supports React Router client-side routes.

`VITE_` values are bundled into client-side code. Never put database passwords, JWT secrets, or other private credentials in frontend environment variables.

## Current modules

- Role-specific dashboards for employees, managers, and administrators.
- Employee leave application with date and available-balance validation. Supporting document upload is intentionally excluded.
- Employee leave history with server-side filters, pagination, and cancellation of pending personal requests.
- Manager team directory and approval queue with server-side pagination and manager-scoped backend endpoints. Rejection requires a comment.
- Employee and Manager self-service password change with current-password verification.
- Admin navigation separates the employee directory from a dedicated Administrators section. The Administrators page supports searching, pagination, and create/edit/deactivate controls; the Employees page lists employees and managers only.
- Admin-only Departments page with department create/edit/delete controls.
- Newly created Employees and Managers receive the configured initial leave balances.
- Login page identifies this as Test version 1.0 and links to the project author's GitHub profile.
- Recharts visualizations based on statistics currently exposed by the backend.

Some navigation destinations (reports and leave policies) remain placeholders for later development phases.
