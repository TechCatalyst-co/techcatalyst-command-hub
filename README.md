# TechCatalyst Command Center

Build a production-quality SaaS Admin Hub for TechCatalyst called “TechCatalyst Command Hub.”

Purpose:

Create a secure centralized admin portal where TechCatalyst staff can log in once and access multiple internal SaaS platforms/services from one dashboard. The system must be modular so new services can be onboarded later without rebuilding the hub.

Brand:

Use TechCatalyst branding with a clean, modern, enterprise SaaS design. Use a dark/navy, royal blue, white, and subtle gray palette. The platform should feel like a secure technology operations dashboard.

Core Concept:

The hub is not just a link directory. It should act as a centralized command center for managing TechCatalyst-owned SaaS tools, client platforms, internal services, and future products.

Main Features:

1. Authentication and Secure Login

- Create a secure login page.

- Support email/password authentication.

- Include forgot password flow.

- Include optional MFA placeholder UI.

- Support role-based access control.

- Roles:

  - Super Admin

  - Platform Admin

  - Support Admin

  - Billing/Admin Staff

  - Read-Only User

- Only authenticated users can access the dashboard.

- Use Supabase authentication if available.

- Protect all routes.

2. Main Admin Dashboard

Create a dashboard after login with:

- Welcome header

- User role badge

- Service health summary

- Recently accessed services

- Alerts/notifications panel

- Quick actions

- Service cards grouped by category

Example categories:

- CRM Platforms

- Hosting & Websites

- Invoice Management

- Website Monitoring

- Booking Platforms

- E-Commerce

- Client Portals

- Internal Tools

- Future Services

3. Modular Service Registry

Create a service registry system where admins can add, edit, enable, disable, or archive services.

Each service should have:

- Service name

- Description

- Category

- Service URL

- Logo/icon

- Status: Active, Maintenance, Disabled, Coming Soon

- Environment: Production, Staging, Development

- Access type:

  - Direct Link

  - SSO Link

  - Token-Based Launch

  - Admin Only

- Required role/permission

- Tags

- Notes

- Date added

- Last updated

4. SSO / Service Launch Behavior

Create the UI and backend structure for SSO-style launch.

For MVP:

- Launch services using secure external links.

- Open service in a new tab.

- Track who launched which service and when.

- Show “Launch App” button only if the user has permission.

Design the system so future SSO methods can be added:

- OAuth2

- SAML

- JWT token handoff

- Magic-link launch

- API-key based service authorization

Include a placeholder “SSO Configuration” area for each service with:

- Provider type

- Client ID

- Redirect URL

- Metadata URL

- Token endpoint

- Status

- Notes

Do not expose secrets in the UI. Use placeholder fields and secure database design.

5. User and Team Management

Create an admin section for managing users:

- Invite user

- Edit user role

- Activate/deactivate user

- Assign service access

- View last login

- View account status

- Search/filter users

User profile should include:

- Name

- Email

- Role

- Assigned services

- Status

- Last login

- Created date

6. Permissions System

Implement role-based and service-based permissions.

Permissions should support:

- Global role permissions

- Per-service access

- Admin-only services

- Read-only access

- Disabled account restrictions

Example:

A Support Admin may access LeadHub CRM and Website Monitor but not Billing or System Settings.

7. Audit Logs

Create a security audit log page.

Track:

- User login

- Failed login attempt placeholder

- Service launched

- Service added

- Service edited

- Service disabled

- User invited

- User role changed

- Permission changed

- Settings updated

Audit log fields:

- Timestamp

- User

- Action

- Target service/user

- IP placeholder

- Status

- Details

8. Service Health Monitoring Overview

Create a lightweight health dashboard section.

Each service should show:

- Online

- Degraded

- Maintenance

- Offline

- Unknown

For MVP, allow manual status updates.

Design the structure so later it can connect to real uptime monitoring APIs.

9. Notifications Center

Create a notifications panel for:

- Service down alerts

- Maintenance notices

- User access changes

- New service onboarded

- Billing/system reminders

- Security notices

10. Service Onboarding Wizard

Create a step-by-step wizard to add a new SaaS service to the hub.

Steps:

1. Basic Information

2. Category & Environment

3. Access Method

4. Permissions

5. SSO Configuration Placeholder

6. Review & Publish

The wizard should allow the admin to save as draft or publish.

11. Tenant / Multi-Company Ready Architecture

Design the system so it can support multiple companies or tenants in the future.

For now, TechCatalyst should be the default tenant.

Data model should include:

- Tenant/company table

- Users belong to a tenant

- Services belong to a tenant

- Roles can be tenant-scoped

- Audit logs are tenant-scoped

Future use case:

TechCatalyst could offer this hub to another company as a white-labeled internal admin portal.

12. Settings Area

Create settings pages for:

- Company profile

- Branding

- Security settings

- SSO settings placeholder

- Notification preferences

- Service categories

- User roles

- API/integration placeholders

13. UI/UX Requirements

The app should be modern, responsive, and professional.

Layout:

- Left sidebar navigation

- Top header with user menu

- Search bar

- Main dashboard cards

- Clean tables

- Modal forms

- Status badges

- Role badges

- Empty states

- Loading states

- Confirmation dialogs for destructive actions

Sidebar navigation:

- Dashboard

- Services

- Service Registry

- Add Service

- Users

- Permissions

- Audit Logs

- Health Monitor

- Notifications

- Settings

14. Security Requirements

- Protect all authenticated pages.

- Enforce role-based UI visibility.

- Never show secret values directly.

- Use secure database policies.

- Add audit logging for administrative actions.

- Add confirmation before deleting/disabling services.

- Add session handling.

- Add logout functionality.

- Include secure design comments in code.

15. Suggested Database Tables

Create the database schema for:

tenants

- id

- name

- slug

- logo_url

- primary_color

- status

- created_at

profiles

- id

- tenant_id

- full_name

- email

- role

- status

- last_login_at

- created_at

services

- id

- tenant_id

- name

- description

- category

- service_url

- icon_url

- status

- environment

- access_type

- required_role

- tags

- notes

- created_at

- updated_at

service_permissions

- id

- tenant_id

- service_id

- user_id

- role

- can_launch

- can_admin

- created_at

sso_configurations

- id

- tenant_id

- service_id

- provider_type

- client_id

- redirect_url

- metadata_url

- token_endpoint

- status

- notes

- created_at

- updated_at

audit_logs

- id

- tenant_id

- user_id

- action

- target_type

- target_id

- status

- ip_address

- details

- created_at

notifications

- id

- tenant_id

- title

- message

- type

- severity

- is_read

- created_at

service_categories

- id

- tenant_id

- name

- description

- sort_order

- created_at

16. Initial Seed Services

Seed the dashboard with placeholder TechCatalyst services:

- LeadHub Lite CRM

  Category: CRM Platforms

  URL: https://leadhub.techcatalyst.co/

  Status: Active

  Environment: Production

- Invoice Management

  Category: Billing & Finance

  Status: Coming Soon

  Environment: Development

- Website Health Monitor

  Category: Hosting & Websites

  Status: Coming Soon

  Environment: Development

- Booking Platform

  Category: Booking Platforms

  Status: Coming Soon

  Environment: Development

- Client Portal

  Category: Client Portals

  Status: Coming Soon

  Environment: Development

- Hosting Services Admin

  Category: Hosting & Websites

  URL: https://hostingservices.techcatalyst.co/

  Status: Active

  Environment: Production

17. MVP Behavior

For the MVP, make all core screens functional:

- Login/logout

- Dashboard

- View services

- Add/edit/archive services

- Launch service links

- Manage users

- Assign access

- View audit logs

- Create notifications

- Settings UI

- Service onboarding wizard

18. Design Style

Make the interface feel like:

- Enterprise SaaS

- Secure operations dashboard

- Modern startup admin panel

- Simple enough for non-technical staff

- Powerful enough for technical platform admins

Use cards, tables, badges, clean forms, and clear hierarchy.

19. Important Product Positioning

This platform should become the internal operating system for TechCatalyst’s SaaS ecosystem. It should make it easy to add future apps, control access, monitor services, and give admins one secure place to manage everything.

Build the application with clean reusable components, scalable data structure, and modular architecture.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6827d507-57a9-4364-96f6-d7710900b70a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
