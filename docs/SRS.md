# 1. Introduction

## 1.1 Purpose and audience

This specification defines what the IEEE Zewail City Student Branch web platform must do. The Web Team uses it to write and test issues. Branch leadership and content owners use it to check that the delivered workflows match the brief.

## 1.2 Scope

The platform has a public branch website, an opportunities catalogue and a private workspace for internal work. Authorized administrators maintain public content from the admin panel. Students use the site to discover opportunities and apply at the official source. Members use the private workspace to carry work from assignment through review.

## 1.3 Sources and status

The baseline is the Chairman's **Website Vision & Functional Requirements**, circulated as `Website_Requirements_Final.pdf` (sections 3–14). M1 includes basic event registration and the complete CMS. M2 adds public opportunities and Excel import. M3 and M4 deliver the remaining private workflows. Team members can suggest changes to this plan.

| Term | Meaning |
|---|---|
| Event series / edition | A recurring event and one annual occurrence of that event. |
| Board term | A historical period with its own leadership appointments. |
| Deliverable | An outcome a participating committee owes to a project. A task is an assignment that contributes to it. |
| Permission scope | The part of the platform an assignment applies to: global, committee, project or event. |
| Confirmation | On-screen acknowledgment of a successful registration. Email is outside the initial scope. |

# 2. Overall description

## 2.1 Users and responsibilities

| User | Responsibilities |
|---|---|
| Visitor or student | Browse public content, register for events and open official opportunity links. |
| Content administrator | Maintain authorized public content, media and catalogue entries. |
| Event administrator | Manage assigned events and review or export their registrants, where authorized. |
| System administrator | Manage user accounts, roles, permissions and global settings. |
| Chair and vice chair | Review branch-wide progress using their assigned permissions. |
| Project manager | Define the project, coordinate deliverables with committees and track completion. |
| Committee head | Break deliverables into tasks, assign work and review when permitted. |
| Committee HR | Track or review work according to the committee's review policy. |
| Member | Work on assigned tasks, submit results and respond to feedback. |

One person can hold multiple roles. Assignments may apply to different events, committees or projects. Public history can display approved people who have no account.

<!-- page -->

## 2.2 Milestone boundaries

| Milestone | What must be ready at handoff |
|---|---|
| M1 · Public site, CMS and events | Public pages and history, courses, basic event registration, accounts and scoped administration. The CMS includes page and media editing, publishing, manual opportunities editing, and shared reference and template settings. |
| M2 · Opportunities and Excel | Public opportunity discovery and official links. Download the configured template; upload, validate, preview, confirm and report bulk changes. |
| M3 · Private work | Committee directory and the complete flow from project creation to committee deliverables, tasks, submissions, review and project close. |
| M4 · Visibility and handover | Leadership dashboards, notifications, activity history, configuration and a verified handover to the next board. |

Public navigation reflects what has shipped. Editors can prepare opportunities and their homepage section in M1; the public catalogue and opportunities feed go live in M2. Initial delivery is in English. Native mobile apps, Arabic UI and outbound email are outside this baseline. Hosting and operating arrangements remain open.

## 2.3 CMS ownership from M1

| Area | Editable in M1 |
|---|---|
| Public pages | Page titles, descriptions and page copy; images, approved video or resource links; hero, featured content and announcement blocks; section order and visibility. |
| Site-wide content | Navigation labels and order, social links, branch contact details, join call to action and site-wide banners. |
| Structured content | Historical terms and leadership, committees, event series and editions, registration configuration, courses and resources, and manual opportunity records. |
| Shared configuration | Opportunity categories and approved majors, Excel template settings, opportunity closing-soon window, and project types. M2 and M3 use the saved settings when those workflows ship. |
| Editorial controls | Role-aware editing, preview, publication, unpublishing, archive, permitted deletion, and creator and last-editor attribution. |

<!-- page -->

## 2.4 Product context, assumptions and limits

| Topic | Statement |
|---|---|
| Parts | A public website, an opportunities catalogue and a private workspace share one account system, one database and one admin panel. |
| Users | Students and visitors need no account. Staff sign in with individual accounts. |
| Data | PostgreSQL holds content and records. Uploaded images sit in file storage. Videos stay on YouTube and resources on Google Drive. |
| Opportunities | The branch shares information only. It does not apply for students or guarantee admission, and every entry links to its official source. |
| Assumptions | The branch supplies approved history, logos and media. Content editors can prepare an Excel file. Staff use a modern browser. |
| Constraints | English first. One responsive web app, no native apps. Email, Arabic UI and the hosting plan are not part of the baseline. |
| Privacy | Registrations, member details and submitted files are visible only to people with a matching permission. |
| Phasing | The brief's four phases are a suggested order. This SRS uses the split shown in 2.2. |

## 2.5 Default permission matrix

This matrix shows who may do what by default. Roles are data, so each branch can change them.

| Role | Can by default | Cannot by default |
|---|---|---|
| System administrator | Manage accounts, roles, permissions, settings and all content. | Read private submissions unless also given a scoped role. |
| Chairman | See branch-wide progress. Approve important changes when approval is on. | Edit accounts unless also a system administrator. |
| Vice chairman | See branch-wide operations within assigned permissions. | Approve changes unless delegated. |
| Content administrator | Edit, preview, publish and archive public content, media and opportunities. | Read registrants of events they do not manage. Manage accounts. |
| Event administrator | Edit assigned events and forms. View, search and export their registrants. | Read other events' registrants. |
| Project manager | Create projects, choose committees, set deliverables, track progress and close. | Create tasks inside another committee. |
| Committee head | Create and assign tasks in their committee. Review when the policy allows. | Review another committee's work. |
| Committee HR | Track activity in their committee. Review when the policy allows. | Create projects. |
| Member | See assigned tasks, submit work and comment. | See other members' private submissions. |

# 3. Specific requirements

## 3.1 M1 · Public site and basic registration

| ID | Required behavior | Brief |
|---|---|---|
| FR-01–02 | Show a branch introduction, featured event or event shortcut, featured learning, announcements, key links and official contacts. Admins can add, hide, show and reorder sections; add latest opportunities when M2 ships. | §4.1, §10 |
| FR-03–04 | Publish the IEEE and branch story, approved boards and committee leadership by term, milestones, achievements, activities, partnerships and media as available. Add new terms without replacing old records. | §4.2 |
| FR-05–07 | Provide official contacts, social and join links; use descriptive titles, shareable URLs and responsive layouts. | §3, §11 |
| FR-10–13 | Support standalone events and recurring series with one edition per year. Preserve previous editions. Separate upcoming and past events. Search and filter by year, type, committee and status. Show year, theme, dates, description, location or format, organizers, registration status, approved media and recap links as available. | §4.3 |
| FR-14 | Provide a series page for comparing editions. Baseline: list prior editions and link to details. A dedicated comparison view is a follow-up. | §4.3 |
| FR-15 | Let the event admin publish an external registration link for a standalone event or an edition. A series overview does not accept registrations. | §4.4 |
| FR-16 | Offer built-in registration with configurable basic and custom questions, a deadline, optional capacity and open, closed or full status. Confirm successful submissions on screen. | §4.4 |
| FR-17 | Authorized event admins can view, search and export their event's registrants. Exports must handle spreadsheet formulas safely. | §4.4, §11 |
| FR-20–23 | Show courses and workshops with title, description, category, instructor, date, duration and committee where applicable. Filter by topic, committee, year and type. Support upcoming, ongoing and completed states; distinguish announcements from reusable materials. Support a YouTube recording and one or more Drive links. | §4.5 |
| FR-50–56 | Authorized admins can create, edit, preview, publish, unpublish, archive and delete content within policy. Edit pages, navigation, banners, contacts and media. Maintain structured records, including manual opportunities. Record who created or last edited important content; confirm whether a second person must approve publication. | §6.3, §10 |
| FR-60–65 | Individual accounts and revocable sessions. Store password hashes and configurable roles and permissions. Allow multiple scoped assignments. Check access on the server for every protected request. | §7.1, §8, §11 |
| FR-34, 80 | Admins maintain categories (including merge and deactivate), approved majors, Excel template settings, closing-soon window and project types without changing code. Retain prior board terms and editions. | §5.1, §5.4, §6.2–3, §10 |

**Acceptance:** An authorized editor updates a page, reorders sections, replaces a banner and changes a contact without a code edit. They can maintain reference and template settings and save an opportunity in the admin panel. An event admin publishes a new edition, accepts a registration and exports it. An unrelated admin cannot read its registrants. A visitor can still find the prior edition, board history and course resources.

<!-- page -->

## 3.2 M2 · Opportunities and spreadsheet publishing

| ID | Required behavior | Brief |
|---|---|---|
| FR-30 | Show title, organization, category, summary, full eligibility, majors, academic years, application dates, status, location, delivery mode, funding, official and application links, and publication or update dates as applicable. | §5.1–2 |
| FR-31–32 | Combine category, major, student level, deadline, funding, location and mode filters. Search title, organization or keyword. Sort by newest, deadline or title. | §5.3 |
| FR-33 | Show open, closing soon, closed or rolling status from dates where possible; use a configurable closing-soon window and allow an authorized override. | §5.4 |
| FR-35–36 | Use M1's category and major records. Require an official HTTP(S) source and tell students to verify details there. Use the official source if no application link is supplied. | §5.1–2, §6.2 |
| FR-40–42 | Generate the documented Excel template from M1 configuration. Accept a size-limited `.xlsx` upload. Validate headers, required fields, dates, active categories, approved majors and links. | §6.1–2 |
| FR-43–45 | Preview results and show errors by row before confirmation. On confirmation, save valid rows as drafts or publish according to permission and selection. Report added, updated, skipped and failed rows. Allow individual edits later. | §6.1 |

**Acceptance:** A content admin uploads a file containing new, existing and invalid rows. The preview changes no published content. On confirmation valid rows follow the selected action, errors remain reported and the admin sees a disposition for every row. Students can combine filters and reach the correct official sources.

<!-- page -->

## 3.3 M3 · Private projects, tasks and reviews

| ID | Required behavior | Brief |
|---|---|---|
| FR-70 | Maintain a private directory of committees, members and responsibilities. Private account and member details do not appear in public history. | §7.1, §8 |
| FR-71 | A project manager defines objectives, timeline, milestones, expected outcome and participating committees. Each deliverable identifies its committee and deadline. | §7.1–2 |
| FR-72 | Authorized committee heads create tasks under their deliverables and assign eligible members. Capture project, committee, creator, assignee, priority, due date, instructions and references. | §7.2–3 |
| FR-73 | Members update assigned work, submit files or links, and comment where permitted. Keep each submission available for review. | §7.2–3 |
| FR-74 | An authorized reviewer approves or requests revisions with feedback. Review responsibility can be configured per committee. Record reviewer and time. | §7.2–3 |
| FR-75 | Show not started, in progress, submitted, under review, revision required, approved and overdue. The project manager records the final outcome when all required deliverables are approved. | §7.2, §7.4 |

**Acceptance:** A project manager involves two committees. Each creates and assigns work. A reviewer requests a revision on one task, and the member resubmits; both submission attempts remain visible to authorized actors. Committees cannot review each other's work without permission. The project manager closes the project after required deliverables are approved.

## 3.4 M4 · Dashboards, communication and handover

| ID | Required behavior | Brief |
|---|---|---|
| FR-76, 79 | Show project completion, tasks by status and committee, overdue work, upcoming deadlines, submissions awaiting review, milestones and blockers. Chair and vice chair get the branch-wide view their roles allow. | §7.5, §8 |
| FR-77 | Notify members about assignment, deadline changes, feedback and revision requests. Notify relevant reviewers on submission and project managers on important deliverable changes. Remind the right users of upcoming and overdue work. Link to the authorized task or project. | §9 |
| FR-78 | Record activity with actor, action, target and time. Let users view history within their permissions. | §7.1, §10 |

**Acceptance:** A chair can identify overdue work and the committee responsible. A new task moves through submission and review; the right people see notifications and the activity trail. An authorized successor takes over the existing CMS and permissions without replacing archived records. The team demonstrates a backup restore with matching database and file data.

<!-- page -->

# 4. Use case model

## 4.1 UC-01 · Update the website without code (M1)

| Field | Description |
|---|---|
| Primary actor | Authorized content editor. |
| Main flow | Change a published page's copy and media. Reorder or hide sections, update a contact link, and preview the result. Publish with the appropriate permission. |
| Alternatives | Saving a working draft leaves the current page live. If an asset or link is invalid, keep the draft and show the problem before publication. |
| Result | The public site reflects the published change. The editor and publication time are recorded. |

## 4.2 UC-02 · Publish a new annual edition (M1)

| Field | Description |
|---|---|
| Primary actor | Authorized content administrator. |
| Preconditions | The actor has edit and publish access to the applicable event. |
| Main flow | Select or create a series. Add the new year's edition. Enter details, media and registration mode. Preview. Publish. |
| Alternatives | If that series already has the year, the system rejects the duplicate. Invalid dates or links prevent publication. If approvals are required, submit for review before publication. |
| Result | The new edition has its own public page. Earlier editions remain accessible. The publication records the actor and time. |

## 4.3 UC-03 · Register for an event (M1)

| Field | Description |
|---|---|
| Primary actor | Visitor registering for a published standalone event or edition. |
| Preconditions | Registration is open for that event. A series overview directs the visitor to its editions. |
| Main flow | Open the edition. Read the eligible fields and privacy notice. Submit. The system checks configured answers, deadline and capacity before saving. Show confirmation after the save succeeds. |
| Alternatives | External mode leads to the approved link. If answers are invalid, keep editable values and show errors. If registration is closed or full, save nothing and show the current status. |
| Result | One accepted submission is available only to authorized event admins for viewing, search and export. |

<!-- page -->

## 4.4 UC-04 · Import opportunities (M2)

| Field | Description |
|---|---|
| Primary actor | Authorized opportunities administrator. |
| Preconditions | The actor has import permission. Publishing additionally requires publish permission. |
| Main flow | Download the template, fill one opportunity per row, upload it, inspect validation and proposed changes, then confirm save as drafts or publish. Review the summary. |
| Alternatives | Wrong template or invalid file: reject with a clear reason. Invalid rows: mark them and exclude them; ambiguous matches require correction. A second confirmation must not apply the same batch again. |
| Result | Eligible rows are applied; every row has a recorded outcome. Imported entries can be edited. |

## 4.5 UC-05 · Assign, review and close work (M3)

| Field | Description |
|---|---|
| Primary actors | Project manager, committee head, assigned member, authorized reviewer. |
| Main flow | Select participating committees. Agree deliverables and deadlines. Assign eligible members. Members submit work. Review each submission. Approve deliverables once their required work is accepted. Record the final outcome and close. |
| Alternatives | Request revision with feedback; a resubmission retains the earlier attempt. Reject actions outside the user's scope or invalid workflow transitions. |
| Result | Task and review history remains available and the project shows the final outcome. |

## 4.6 UC-06 · Follow up on delayed work (M4)

| Field | Description |
|---|---|
| Primary actors | Project manager, chair or vice chair with the required scope. |
| Main flow | Open the dashboard, filter by project or committee, open an overdue task or blocked deliverable, and inspect its recent updates. Assigned users receive reminders appropriate to their work. |
| Alternatives | A revoked or unauthorized user cannot open private data through a dashboard card or old notification. |
| Result | Leadership can see the owner and next action for delayed work. The view and notifications reflect current access. |

<!-- page -->

# 5. Key terms

See the Software Design Document for detailed class diagrams and the Chen ERD.

| Concept | Meaning |
|---|---|
| Event series / edition | A series groups annual editions. An edition keeps its own date, organizers, media, recap and registration mode. |
| Registration form / submission | The form defines what to ask. A submission records one registrant's answers to a particular form. |
| Course / resource | A learning item links to its recording and materials. |
| Person / board membership | A term appointment records a person's role in branch history. It can exist independently of a login. |
| Role assignment | Gives a particular account one role within a scope. A role groups permissions. |
| Opportunity / import row | An opportunity leads to its official source. An import row records the result of processing one row in a batch. |
| Project / deliverable / task | A project has outcomes shared across committees. A deliverable belongs to a participating committee; tasks are assigned pieces of work. |
| Submission / review | A submission is one attempt. A review records the decision and feedback for that attempt. |

<!-- page -->

# 6. Quality requirements and release checks

| ID | Requirement and evidence |
|---|---|
| NFR-01 | Validate at the server boundary, use parameterized database queries, keep secrets out of Git and enforce scope on every protected request. Verify with a denied request as well as an authorized one. |
| NFR-02–03 | Keep registrant, member and submission data private. Permit approved file types and sizes only; check access before serving private files. Test a direct request from another user. |
| NFR-04 | Back up the database and required file data. Document the production schedule and demonstrate a restore before handover. |
| NFR-05 | A new contributor can set up the repo from the README and find requirements and acceptance checks for their work. |
| NFR-06 | Use readable text, visible focus, labels, accessible errors and keyboard operation. Exercise a public form and a private workflow without a mouse. |
| NFR-07 | Test key public pages on mobile and handle media efficiently. Link to hosted videos rather than uploading source video files. |
| NFR-08 | Keep UI text separate enough to support a later Arabic interface. The baseline interface is English. |

## 6.1 Decisions to confirm

| Needed by | Decision |
|---|---|
| M1 registration | Confirm guest registration, permitted fields including university ID, duplicate criteria, retention and export access. |
| M1 CMS | Confirm content approval, publisher and settings permissions, who supplies approved history and media, and the initial categories, majors, template labels and closing-soon window. |
| M2 | Confirm import matching fields, expected file sizes and any migration of prepared records into the public catalogue. |
| M3 | Confirm whether head, HR, either or both must review in each committee, and who approves a deliverable. |
| M4 | Confirm dashboard progress rules and reminder cadence; confirm hosting, backup ownership and recovery targets before launch. |

# 7. Rules and reference data

## 7.1 Excel template columns

The M1 template settings produce this file. Admins can rename columns, but the documented template must stay consistent.

| Column | Required | Rule |
|---|---|---|
| Title | Yes | Name of the opportunity. |
| Organization | Yes | Company, university, institution or organizer. |
| Category | Yes | Must match an active category. |
| Short Description | Yes | Summary for the listing card. |
| Full Description | Recommended | Detail page text. |
| Eligible Majors | Yes | Approved names, separated by semicolons. |
| Eligible Academic Years | Recommended | Semicolon-separated years, or All. |
| Deadline | Yes, or Rolling | YYYY-MM-DD, or Rolling / No Fixed Deadline. |
| Opening Date | No | YYYY-MM-DD if known. |
| Location | No | Country, city or Online. |
| Mode | No | On-site, Remote or Hybrid. |
| Funding | No | Fully Funded, Partially Funded, Unfunded or Not Specified. |
| Eligibility / Requirements | No | Conditions and documents. |
| Official URL | Yes | HTTP(S) source page. |
| Application URL | Recommended | Direct link, if different. |
| Image URL | No | Validated HTTP(S) image link. |

## 7.2 Status rules

| Item | State | Rule |
|---|---|---|
| Registration | Open | Built-in mode, before the deadline, and below capacity. |
| Registration | Full | The accepted count has reached capacity. |
| Registration | Closed | Deadline reached, switched off, or the event is not published. Closed takes precedence over full. |
| Opportunity | Not yet open | The opening date is in the future. |
| Opportunity | Open | Applications have opened and the deadline has not passed. |
| Opportunity | Closing soon | The deadline falls within the configured number of days. |
| Opportunity | Closed | The deadline has passed. |
| Opportunity | Rolling | No fixed deadline. An authorized admin can override any status. |
| Course | Upcoming, ongoing, completed | Set by an admin. Announcements and materials are shown separately. |
| Task | Not started | Assigned, no work yet. |
| Task | In progress | The member is working. |
| Task | Submitted | Work sent for review. |
| Task | Under review | A reviewer has opened it. |
| Task | Revision required | The reviewer asked for changes. A resubmission creates a new attempt. |
| Task | Approved | The reviewer accepted it. |
| Task | Overdue | Past the due date and not approved. Derived, not set by hand. |
| Content | Draft, published, unpublished, archived | Only published content is public. |

## 7.3 Site map

| Public site | Private and admin area |
|---|---|
| Home | Dashboard |
| About IEEE, branch history and previous boards | Projects and project details |
| Committees | Tasks, submission and review |
| Events, event details and registration | Committees and members |
| Courses and workshops, with details | Notifications |
| Opportunities, filters and details | Profile and account settings |
| Contact and join | Admin panel: content, opportunities and import, roles and permissions |

## 7.4 Definition of done and coverage

| Check from the brief | Milestone | Requirements |
|---|---|---|
| A visitor understands the branch and finds history, committees and contacts. | M1 | FR-03, 04, 05 |
| A visitor browses events, opens one and registers when enabled. | M1 | FR-10 to 16 |
| A visitor finds a course and opens its YouTube and Drive resources. | M1 | FR-20 to 23 |
| A student filters opportunities and opens the official link. | M2 | FR-30 to 36 |
| An admin uploads Excel, previews, sees errors and publishes valid rows. | M2 | FR-40 to 45 |
| The branch adds a new annual edition without overwriting old ones. | M1 | FR-10, 13, UC-02 |
| A project manager runs a project across several committees. | M3 | FR-71, UC-05 |
| Heads assign tasks and members submit work. | M3 | FR-72, 73 |
| Reviewers approve or request revisions. | M3 | FR-74, 75 |
| Chair and vice chair see overall progress. | M4 | FR-76, 79 |
| Private data stays behind role-based access. | M1 | FR-60 to 65, NFR-01 to 03 |
