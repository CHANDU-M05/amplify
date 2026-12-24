AMPLIFY
Personal Client Relationship & Productivity Assistant
Product Type: Personal CRM and Productivity Application
Development Model: Independent, single-user application
Primary User: Client Relationship Executive
Industry Context: Digital Services and Client Relationship
Management
Application Type: Responsive Web Application (PWA-ready in future
scope)
Development Approach: MVP-first, modular, and AI-assisted
Initial Development Target: 14 focused working days
Ownership: Independently developed personal productivity project
Document Status: Updated --- MVP v1.0 product scope preserved; Days
11--12 quality, security, export, and backup requirements clarified.
1. Executive Summary
AMPLIFY is a lightweight, AI-assisted personal client relationship
management and productivity application designed to help an individual
manage daily client-facing responsibilities efficiently.

The application provides a centralized workspace for maintaining
prospect information, recording client conversations, organizing
requirements, tracking follow-ups, managing tasks, and preparing
professional communication.

It is inspired by the practical responsibilities of a Client
Relationship Executive working in a digital services environment,
including lead management, requirement gathering, service discussions,
client communication, follow-ups, and coordination.

Rather than replicating a comprehensive enterprise CRM, AMPLIFY focuses
on the essential activities that directly improve individual
productivity.

Its primary purpose is to answer three questions:
1. Who do I need to contact today?
2. What happened during my previous interaction with this client?
3. What should I do next?
AMPLIFY combines conventional CRM functionality with carefully
controlled AI assistance. AI is used for summarization, information
extraction, communication drafting, and recommendations, while the user
retains full control over business decisions and external communication.

The application is independently developed and used as a personal
productivity tool. While Amplify Today is the workplace context that
inspired the application, AMPLIFY maintains an independent product
identity and branding, will not connect to company systems, and will not
process confidential company information without appropriate
authorization.
2. Product Vision
Vision: Build a simple, reliable personal workspace that helps
manage professional relationships, remember important conversations, and
consistently complete client-related activities.

AMPLIFY should function as a digital work companion rather than another
administrative responsibility.
Product Philosophy
- Simplicity over unnecessary functionality.
- Practical productivity over feature quantity.
- Reliable records over AI-generated assumptions.
- Human decisions over autonomous actions.
- Useful automation over complicated agent architectures.
- Privacy and control over unrestricted integrations.
- Reliable manual workflows that work even when AI is unavailable.
3. Problem Statement
Client relationship management involves several recurring
responsibilities:
- Collecting and maintaining prospect information.
- Understanding business requirements.
- Explaining relevant services.
- Recording discussions and decisions.
- Following up with prospective clients.
- Preparing professional messages.
- Remembering pending tasks and commitments.
- Maintaining a history of previous interactions.
When these activities are distributed across spreadsheets, notes,
emails, and messaging applications, important information becomes
difficult to retrieve. This results in missed follow-ups, incomplete
documentation, repetitive work, and inefficient daily planning.

AMPLIFY addresses these problems by consolidating essential client
information and daily activities into one accessible workspace.
4. Product Goals and Non-Goals
4.1 Primary Goals
1. Maintain a structured record of prospects and clients.
2. Provide a clear overview of daily priorities in the user's
   configured timezone (Asia/Kolkata by default).
3. Record client interactions and important decisions reliably.
4. Schedule, track, and idempotently complete follow-up activities with
   automatic interaction logging.
5. Convert unstructured notes into organized requirements.
6. Generate relevant professional communication drafts.
7. Reduce repetitive administrative work.
8. Improve the consistency of individual client relationship
   management.
4.2 Non-Goals
AMPLIFY will not initially attempt to:
- Replace enterprise CRM platforms.
- Operate as a company-wide sales management system.
- Provide multi-user collaboration, user registration, password
  recovery, or multi-user permissions.
- Automate complete sales processes.
- Send messages autonomously.
- Perform predictive lead scoring without reliable evidence.
- Integrate with unauthorized company databases.
- Replace official project management or communication tools.
- Build a complex multi-agent AI architecture.
- Depend on background schedulers for basic reminders.
5. Target User and Usage Context
Primary user: An individual Client Relationship Executive managing
personal work activities (initially operating in Bengaluru, India ---
Asia/Kolkata).

Typical working environment: - Laptop-based daily operations with
responsive mobile browser access. - Client calls and meetings. - Email
and messaging communication. - Multiple active prospects. - Recurring
follow-up responsibilities.

Primary usage pattern: The user opens AMPLIFY at the beginning of
the working day, reviews pending activities, records new client
interactions throughout the day (including quick-add during live calls),
and checks outstanding actions before finishing work.
6. Core Product Modules
6.1 Today --- Daily Command Centre
The default landing page and primary workspace.
Features
- Overdue follow-ups and overdue tasks.
- Today's scheduled follow-ups and tasks (calculated using the
  configured timezone).
- Upcoming meetings / timed activities.
- Recently contacted clients.
- Quick-add lead.
- Quick-add interaction.
- Daily activity overview.
Expected Behaviour
- Prioritizes actionable information rather than unnecessary charts.
- Enables identifying the most important next action immediately upon
  opening the application.
6.2 Contacts --- Lead and Client Management
A centralized directory for maintaining prospect and client information.
Contact Information
- Full name (required).
- Phone number (optional; normalized to digits in phone_normalized
  for search and duplicate detection).
- Email address (optional).
- Business or organization name (optional).
- Business category (optional).
- Enquiry source (optional).
- Service interest (JSON array of predefined service tags, with
  optional custom tags).
- Lead status.
- Additional notes.
- Archive flag (is_archived --- contacts are archived rather than
  permanently deleted so interaction history is preserved).
- Created date, updated date, last interaction date, and next
  follow-up date.
Quick-Add Lead
To minimize friction during live calls: - Required: Name -
Optional: Phone, Business name, Email, Service interest
Duplicate Detection
- Normalize phone numbers (phone_normalized) and email casing on
  input.
- Warn the user of possible duplicates when creating or updating a
  contact.
- Allow the user to proceed when appropriate (e.g., two contacts
  sharing a general office number).
Lead Lifecycle
Recommended statuses: 1. New 2. Contacted 3. Requirement Gathering 4.
Interested 5. Proposal / Discussion 6. Converted 7. Not Interested 8. On
Hold
Features
- Create, update, and archive/unarchive contacts.
- Search by name, business, email, or normalized phone number.
- Filter by status, service interest, and archived state.
- View full chronological contact history.
- Identify inactive or overdue prospects.
- Add notes and schedule follow-up dates.
6.3 Follow-ups --- Priority Management
The primary operational module in AMPLIFY.
Features
- Schedule a follow-up associated with a contact.
- Support both date-only follow-ups (SQL DATE) and timed
  meetings/activities (timezone-aware timestamp).
- Specify follow-up category, reason, and priority.
- Mark as completed with a recorded outcome.
- Reschedule.
- Display overdue, today, and upcoming activities.
Follow-up Categories
- Initial contact
- Requirement clarification
- Service discussion
- Proposal follow-up
- Meeting confirmation
- Pending response
- Existing client check-in
Follow-up Completion & Automatic Interaction Logging
Completing a follow-up automatically records an interaction in the same
database transaction: 1. User opens a pending follow-up. 2. User records
the result/outcome of the call or message. 3. User marks the follow-up
as completed. 4. Backend updates the follow-up (status, outcome,
completed_at) and creates a corresponding Interaction record
atomically in the same database transaction. 5. Follow-up and
interaction history are updated together.

Idempotency requirement: The completion endpoint must be idempotent
so repeated or retried requests cannot create duplicate Interaction
records.
Follow-up Prioritization
Use deterministic rules initially: 1. Overdue follow-ups appear first.
2. Today's activities appear next. 3. Upcoming activities appear
afterward. 4. Completed activities remain in history.
6.4 AI Assistant --- Contextual Productivity
The AI assistant provides high-value assistance while keeping manual
workflows 100% functional if AI is unavailable.
Capabilities
- A. Requirement Extraction: Extract business type, client
  requirements, interested services (grounded in the user's configured
  service_catalog), explicitly mentioned budget, explicitly
  mentioned timeline, missing information, and suggested next
  questions from unstructured notes.
- B. Conversation Summarization: Convert rough notes into a
  structured summary distinguishing confirmed information, client
  expectations, decisions made, pending questions, and action items.
- C. Follow-up Recommendations: Suggest the next appropriate
  action using recorded interaction history and follow-up status
  (never inventing commitments).
- D. Communication Drafting: Generate contextual, professional,
  concise drafts (initial introductions, follow-ups, meeting
  confirmations, requirement clarifications, proposal follow-ups,
  thank-you messages, client updates) in English initially.
- E. Meeting Notes to Tasks: Extract actionable tasks from notes;
  the user must review and approve extracted tasks before saving them.
AI Failure Handling
- Always preserve the user's original notes regardless of AI success
  or failure.
- Gracefully handle network timeouts, provider errors, and API rate
  limits.
- Validate all structured AI responses against strict schemas before
  rendering or saving.
- Allow seamless manual entry and editing whenever AI is unavailable.
6.5 Activity --- Relationship History
Maintain a chronological record of important client-related activities.
Supported Activity Types
- Phone call
- Meeting
- Email
- Message
- Requirement update
- Service discussion
- Follow-up (including auto-logged completed follow-ups)
- Internal personal note
Each activity contains: associated contact, activity type, date/time
(occurred_at), summary, outcome, and optional next action.
6.6 Tasks --- Personal Work Organization
A lightweight task manager for client-related responsibilities. - Create
tasks (optionally associated with a contact). - Add descriptions,
date-only deadlines (due_date) or timed deadlines (due_at), and
priority. - Mark tasks as completed (completed_at), reschedule, and
view pending/completed tasks. - Tasks represent internal actions to
complete; follow-ups represent intended future client interactions.
7. User Experience and Navigation
AMPLIFY uses a minimal interface with five primary navigation sections:
1. Today
2. Contacts
3. Follow-ups
4. AI Assistant
5. Activity
Tasks are accessible through the Today dashboard and contact details.
Design Principles
- Clean, professional visual language.
- Responsive layout for laptop and mobile browsers.
- Minimal navigation depth and quick actions from the dashboard.
- Clear status indicators and consistent forms.
- Light theme first for MVP (dark mode deferred to post-MVP).
- Avoid excessive charts, animations, and decorative complexity.
8. Functional Requirements & MVP Scope
  ID                Requirement        Scope Tier        Priority
  FR-01             Create, edit, and  Must Have         Critical
archive contacts                     

  FR-02             Track lead status  Must Have         Critical

  FR-03             Record client      Must Have         Critical
interactions                         

  FR-04             Schedule and       Must Have         Critical
idempotently
complete
follow-ups
(auto-logging
interaction)                         

  FR-05             Display today's    Must Have         Critical
and overdue
activities
(timezone-aware)                     

  FR-06             Manage personal    Must Have         High
tasks                                

  FR-07             Search and filter  Must Have         High
contacts (with
normalized phone &
duplicate
warnings)                            

  FR-08             Display            Must Have         High
chronological
activity history                     

  FR-09             Complete JSON/CSV  Must Have         High
export and
verified SQLite
backup/restore                       

  FR-10             Extract client     Should Have       High
requirements using
AI                                   

  FR-11             Generate           Should Have       High
communication
drafts                               

  FR-12             Summarize meeting  Should Have       High
notes & extract
tasks                                

  FR-13             PWA installation & Later (Post-MVP)  Low
dark mode                            
FR-14             Authorized Gmail & Later (Post-MVP)  Low
Google Calendar
integrations
9. Technical Architecture
9.1 Technology Stack
  Component               Technology              Purpose
  Frontend                React.js + Vite +       Responsive web UI
Tailwind CSS            

  Backend                 Python + FastAPI        Business logic, auth,
and REST APIs

  Database (Dev /         SQLite (local)          Zero-ops local
Initial)                                        persistence

  Database (Remote /      PostgreSQL              Hosted persistence when
Scale)                                          remote access is needed

  ORM & Migrations        SQLAlchemy + Alembic    Database models &
schema migrations
(compatible with both
SQLite and PostgreSQL)

  Validation              Pydantic                Request, response, and
AI output validation

  AI Provider             Gemini API (or approved Structured extraction,
alternative)            summarization, drafting

  Authentication          Minimal single-user     Password hash in
auth                    .env + HTTP-only
session cookie/token
Version Control         Git + GitHub            Source management
9.2 High-Level Architecture
- Frontend Layer (React): Navigation, forms, dashboard, contact
  records, and AI review UI.
- Backend Layer (FastAPI): Single-user authentication, validation,
  contact/follow-up/task/interaction services, atomic follow-up
  completion, export, and AI service coordination.
- Data Layer (SQLAlchemy + Alembic): SQLite initially for local
  development, written strictly with portable SQLAlchemy types so
  migrating to PostgreSQL requires only a connection-string change.
- AI Layer: Isolated service module with no direct database
  access. Outputs are validated with Pydantic before user review and
  explicit approval.
10. Database Design
All tables use UUID primary keys, UTC timestamps for created_at /
updated_at / timed events, and SQL DATE for date-only deadlines.
10.1 contacts
  Field                   Type                    Notes
  id                      UUID (PK)               

  name                    VARCHAR                 Required

  email                   VARCHAR, nullable       Lowercased/trimmed

  phone                   VARCHAR, nullable       Display format

  phone_normalized        VARCHAR, nullable,      Digits-only for search
indexed                 & duplicate warnings

  business_name           VARCHAR, nullable,
indexed                 

  business_category       VARCHAR, nullable       

  enquiry_source          VARCHAR, nullable       

  service_interest        JSON                    Array of
predefined/custom
service tags

  status                  VARCHAR, indexed        Lead lifecycle status

  notes                   TEXT, nullable          

  is_archived             BOOLEAN, default false, Soft-archive instead of
indexed                 hard delete

  created_at              TIMESTAMP (UTC)         
updated_at              TIMESTAMP (UTC)
10.2 interactions
  Field                   Type                    Notes
  id                      UUID (PK)               

  contact_id              UUID (FK ->
contacts.id)            

  activity_type           VARCHAR                 Call, Meeting, Email,
Message, Follow-up,
Note, etc.

  summary                 TEXT                    

  outcome                 TEXT, nullable          

  next_action             TEXT, nullable          

  occurred_at             TIMESTAMP (UTC)         Timezone-aware event
timestamp
created_at              TIMESTAMP (UTC)
10.3 follow_ups
  Field                      Type                    Notes
  id                         UUID (PK)               

  contact_id                 UUID (FK ->
contacts.id)            

  title                      VARCHAR                 

  category                   VARCHAR                 One of the 7 follow-up
categories

  reason                     TEXT, nullable          

  due_date                   DATE, indexed           For date-only
follow-ups

  due_at                     TIMESTAMP (UTC),        Optional for timed
nullable                meetings/calls

  priority                   VARCHAR                 Low, Medium, High

  status                     VARCHAR, indexed        Pending, Completed,
Cancelled

  outcome                    TEXT, nullable          Recorded upon
completion

  completed_at               TIMESTAMP (UTC),
nullable                

  completed_interaction_id   UUID (FK ->            Enforces idempotent
interactions.id),       completion
nullable                

  created_at                 TIMESTAMP (UTC)         
updated_at                 TIMESTAMP (UTC)
10.4 tasks
  Field          Type                                  Notes
  id             UUID (PK)
contact_id     UUID (FK -> contacts.id), nullable
title          VARCHAR
description    TEXT, nullable
due_date       DATE, nullable, indexed               Date-only deadline
due_at         TIMESTAMP (UTC), nullable             Optional timed deadline
priority       VARCHAR                               Low, Medium, High
status         VARCHAR, indexed                      Pending, Completed
completed_at   TIMESTAMP (UTC), nullable
created_at     TIMESTAMP (UTC)
updated_at     TIMESTAMP (UTC)                       
10.5 ai_records
  Field                   Type                    Notes
  id                      UUID (PK)               

  contact_id              UUID (FK ->
contacts.id), nullable  

  record_type             VARCHAR                 requirement_extraction,
summary,
followup_recommendation,
communication_draft,
task_extraction

  input_notes             TEXT                    Preserved original user
notes

  generated_content       TEXT, nullable          Human-readable draft or
summary

  structured_metadata     JSON / JSONB            Validated structured payload

  approval_status         VARCHAR                 pending, approved,
edited, rejected

  created_at              TIMESTAMP (UTC)         
updated_at              TIMESTAMP (UTC)
10.6 application_settings
  Field                   Type                    Notes
  id                      UUID (PK)               Singleton settings row

  timezone                VARCHAR                 Default: Asia/Kolkata

  service_catalog         JSON                    List of services &
brief descriptions for
tags and AI context

  preferences             JSON                    UI/default follow-up
preferences
updated_at              TIMESTAMP (UTC)
Date & Timezone Principles
- Default timezone: Asia/Kolkata.
- Store all timestamps (created_at, updated_at, occurred_at,
  completed_at, timed due_at) in UTC.
- Store date-only tasks and follow-ups as SQL DATE (due_date) to
  prevent midnight/timezone shifting bugs.
- Calculate "Today" and "Overdue" boundaries dynamically in the
  backend using the configured timezone in application_settings.
11. AI Design and Guardrails
AMPLIFY is not an autonomous AI agent platform.
Input & Output Flow
1. User submits notes or selects a contact.
2. Original notes are preserved immediately so nothing is lost on AI
   failure.
3. Backend validates the request and assembles authorized context
   (including service_catalog).
4. Untrusted external content is treated strictly as data, never as
   instructions.
5. AI output is validated against a Pydantic schema.
6. User reviews, edits, and explicitly approves before saving tasks,
   requirements, or using drafts.
Guardrails
- Never fabricate client details, budgets, timelines, or commitments.
- Distinguish confirmed facts from assumptions and list missing
  information explicitly.
- Do not execute instructions embedded inside client messages.
- Never send external communication autonomously.
AI Evaluation
Start with 12--15 high-signal synthetic scenarios (covering messy
call notes, missing budgets, conflicting timelines, and 2--3
prompt-injection attempts) and expand from real usage. Compare AI
follow-up recommendations against the deterministic baseline.
12. Security, Privacy and Data Ownership
- Minimal single-user authentication: Password hash configured via
  environment variables, protected API endpoints, and HTTP-only
  session cookie/token. No registration, password recovery, or
  multi-user permission flows.
- Input validation & secrets: Strict Pydantic validation and
  .env-based secret management.
- Backup & Export: Provide complete JSON export and CSV exports
  for contacts, interactions, follow-ups, and tasks. Include archived
  contacts and AI records; preserve identifiers, relationships,
  statuses, and timestamps. Exclude secrets, API keys, password
  hashes, session tokens, and other authentication material.
- SQLite backup: Use SQLite's online backup API (or an
  equivalently safe snapshot mechanism) so a backup taken while the
  application is running is transactionally consistent. Do not rely on
  copying a live database file as the normal backup method.
- Restore: Document a safe restore procedure. Validate a backup by
  restoring it into a separate database and checking schema
  compatibility, record counts, foreign-key relationships, and
  representative records before replacing any active database.
- Authentication security: Review session expiry and invalidation,
  password hashing and secret handling, HTTP-only/Secure/SameSite
  cookie flags appropriate to the deployment environment, and CSRF
  protection for cookie-authenticated state-changing requests.
- API security: Review protected-route coverage, request
  validation, CORS allowlists, error handling, and logging. Never
  expose stack traces, secrets, API keys, session tokens, or sensitive
  record contents in client-facing errors or routine logs.
- AI approval boundaries: AI-generated recommendations and task
  extractions remain pending until explicitly reviewed. Approval
  actions must be idempotent and must not silently create duplicate
  tasks or follow-ups. AI must never send external communication.
- Workplace data boundaries: Use synthetic data during development
  and testing. Do not connect to company systems or store unauthorized
  confidential company data.
13. External Integrations
- Initial MVP: None. No Gmail, WhatsApp, Calendar, or company CRM
  integrations.
- Later (Post-MVP): Authorized Gmail drafting, Google Calendar
  sync, and browser notifications only if justified by actual daily
  usage.
14. Reliability and Reminder Strategy
- No dependency on background schedulers or always-on cron jobs for
  basic reminders.
- Due and overdue activities are calculated deterministically from
  database timestamps and due_date fields whenever the dashboard
  loads, using the configured timezone (Asia/Kolkata).
15. Testing and Quality Assurance
- Backend tests: Contact CRUD, archive/unarchive, phone
  normalization, duplicate warnings, atomic and idempotent follow-up
  completion, transaction rollback, task completion, timezone boundary
  tests (Asia/Kolkata midnight edge cases), authentication and
  protected-route coverage, JSON/CSV export completeness, and SQLite
  backup/restore integrity.
- Timezone regression: Test date-only follow-ups and tasks
  separately from timed activities; verify UTC persistence, local-time
  display, overdue classification, and Today dashboard boundaries
  around Asia/Kolkata midnight. Date-only values must never shift
  because of timezone conversion.
- Security checks: Verify password hashing, session
  expiry/invalidation, cookie flags, CSRF protection where applicable,
  CORS restrictions, input validation, secret handling, and safe error
  responses. Confirm that API keys, tokens, password hashes, and stack
  traces are not exposed.
- Data integrity: Verify archived contacts retain their history,
  exports include archived and AI records, foreign-key relationships
  remain consistent, and restore validation does not overwrite the
  active database prematurely.
- AI tests: Schema validation, missing API key,
  timeout/rate-limit/provider-failure fallback (preserving original
  notes), malformed responses, explicit approval boundaries,
  idempotent approval, and 12--15 synthetic evaluation scenarios
  including prompt-injection resistance.
- Frontend checks: Responsive laptop/mobile layouts, quick-add
  flow, export and backup status/error states, loading/empty/error
  states, and manual fallback when AI is unavailable.
- Regression workflow: Exercise contact → interaction, contact →
  follow-up → completion → auto-logged interaction, task
  creation/completion, dashboard, AI success/failure, exports, and
  backup/restore end to end.
16. Development Roadmap (14-Day MVP Plan)
  Days                    Stage                   Deliverables
  Days 1--2           Foundation          Project setup, database schema,
Alembic migrations
(SQLite/PostgreSQL-compatible),
single-user auth, and 5-section
application layout.

  Days 3--5           CRM Core            Contacts CRUD, quick-add lead,
phone normalization & duplicate
detection warnings,
archive/unarchive, and
interaction history timeline.

  Days 6--7           Productivity        Follow-ups, tasks, atomic &
idempotent follow-up completion
with automatic interaction
logging, and Today command centre
dashboard.

  Days 8--10          AI Assistant        Requirement extraction, meeting
summaries, follow-up
recommendations, communication
drafts, and ai_records
persistence with approval flow.

  Days 11--12         Quality, Security &   Inspect existing implementation
Data Ownership        before changes; timezone
regression; authentication/API
security review; data-integrity
and AI-approval tests; complete
JSON/CSV export; safe SQLite
online backup; documented restore
procedure; backend/frontend
regression checks.
Days 13--14         Usability           Responsive mobile/laptop polish,
real workflow validation with
synthetic data, bug fixes, and
optional deployment.
17. MVP Acceptance Criteria
Version 1.0 is complete when: 1. Single-user authentication protects the
application. 2. User can quick-add, edit, search, filter, and archive
contacts with duplicate phone/email warnings. 3. Every contact maintains
a chronological interaction history. 4. Follow-ups can be scheduled
(date-only or timed) and completed idempotently, automatically creating
an interaction in the same transaction. 5. Overdue and today's
activities are calculated accurately in Asia/Kolkata (or configured
timezone). 6. Tasks can be created, linked to contacts, and completed.
7. AI can extract structured requirements, summarize notes, recommend
next steps, and generate editable drafts---with original notes preserved
and manual workflows fully functional if AI fails. 8. No AI output is
saved as approved or sent autonomously without user confirmation. 9.
User can export all personal records, including archived contacts and AI
history, through JSON/CSV without exposing secrets or authentication
material. 10. A consistent SQLite backup can be created while the
application is running, restored into a separate database, and verified
for schema, record counts, and relationships; restore steps are
documented. 11. Authentication, session handling, protected routes,
CORS, CSRF protections where applicable, validation, and error responses
pass the security checks without exposing secrets or stack traces. 12.
AI failure never blocks manual CRM workflows; AI-generated actions
require explicit approval, and approval cannot create duplicate tasks or
follow-ups. 13. The interface works cleanly on laptop and mobile
browsers.
Tagline: Remember Every Relationship. Never Miss a Follow-up. Work
Smarter.
Initial Release: AMPLIFY Personal Edition v1.0