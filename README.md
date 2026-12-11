# MY CONNECT – Employee Mobile Application

MY CONNECT is a Flutter-based employee mobile application for an enterprise telecalling ERP and CRM platform.

1. Current Prototype Features

Completed Flutter Modules

✅ Employee Login UI
✅ Employee Dashboard
✅ Lead Management
✅ Lead Details
✅ Simulated Incoming and Outgoing Calls
✅ Call Disposition integrated into the Calling workflow
✅ Follow-up Management
✅ Call History

Implemented Prototype Functionality

✅ Feature-based Flutter project architecture.
✅ Application navigation and reusable UI components.
✅ Simulated calling workflow.
✅ Call Disposition after connected simulated calls.
✅ Call Disposition data saving and display during the application session.
✅ Follow-up management prototype.
✅ Call History prototype.
⚠️ In-app Notifications – demo implementation present; complete functionality not yet verified.

Prototype Validation

✅ flutter analyze – No issues found.
✅ flutter test – All 7 tests passed.
✅ Call Disposition tested successfully on a physical vivo device.

Current Prototype Limitations

⚠️ Calling is simulated. Real telephone calls are not connected.
⚠️ Incoming calls are manually simulated inside the application.
⚠️ Call Disposition data is stored in in-memory demo storage.
⚠️ Follow-up and Call History data are not yet permanently persisted through the backend.
⚠️ Notifications are demo notifications, not verified background push notifications.
⚠️ Employee authentication is not yet connected to the centralized backend.
⚠️ Application data is not yet fully synchronized with MongoDB Atlas.

## 2. Important Prototype Limitations

- Calling is currently simulated. No real telephone calls are connected.
- Incoming calls are manually simulated inside the application.
- Notifications are demo notifications, not background push notifications.
- Application data is currently stored using in-memory demo storage.
- Backend and cloud telephony integrations are planned for future development.

## 3. Planned Technology Stack

| Component | Technology |
|---|---|
| Employee Mobile Application | Flutter |
| Organization Web Application | React.js / Next.js |
| Backend | Node.js and Express.js |
| Database | MongoDB Atlas |
| API Communication | REST APIs |
| Real-time Communication | WebSockets / Socket.IO |
| Authentication | JWT and Role-Based Access Control |
| Push Notifications | Firebase Cloud Messaging |
| Cloud Telephony | Asterisk PBX |
| External Telephony Connectivity | Compatible SIP/Telephony Provider |
| Call Recording Storage | Private S3-Compatible Storage |
| Cloud Hosting | AWS or equivalent cloud platform |

## 4. Getting Started

### Prerequisites

- Flutter SDK
- Android Studio or VS Code
- Android device or emulator
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/NAVODIT-NAGARAJAN/My_connect_app.git
```

Navigate to the project:

```bash
cd My_connect_app
```

Install dependencies:

```bash
flutter pub get
```

Run the application:

```bash
flutter run
```

### Validation

Run Flutter analysis:

```bash
flutter analyze
```

Run Flutter tests:

```bash
flutter test
```

---

# PROJECT DOCUMENTATION

# MY CONNECT
## Centralized Enterprise Tele-calling ERP and CRM Platform

## 1. Project Description

MY CONNECT is a centralized, cloud-based, multi-branch Enterprise Tele-calling ERP and CRM platform designed to simplify and manage an organization's employee operations, customer relationships, lead management and telecalling activities through a unified system.

The platform consists of two frontend applications connected to a common centralized backend and database:

- **Employee Mobile Application:** A Flutter application for employees to manage assigned leads, customers, incoming and outgoing calls, call dispositions, follow-ups, call history and notifications.
- **Organization Web Application:** A React.js / Next.js application for Super Admins, Branch Admins and Team Leaders to manage the organization, branches, employees, departments, teams, telephony configuration, CRM operations, recordings and performance reports.

Both applications communicate with a centralized Node.js and Express.js backend, which manages business logic, authentication, authorization, communication workflows and database operations using MongoDB Atlas.

The platform integrates centralized cloud telephony, CRM, automatic call recording, employee extensions, customer interaction management, follow-up scheduling and performance analytics into one unified enterprise solution.

## 2. System Architecture

### Frontend Applications

- Flutter – Employee Android and iOS application.
- React.js / Next.js – Organization administrative web application.

### Centralized Backend

- Node.js
- Express.js
- REST APIs
- WebSockets / Socket.IO for real-time communication.
- JWT authentication and role-based access control.

### Database

- MongoDB Atlas – Centralized database for organizational, employee, CRM, call and follow-up information.

### Telephony Infrastructure

- Asterisk PBX – Proposed self-hosted, open-source centralized PBX.
- One external SIP/telephony provider account.
- Exactly two organization-wide virtual telephone numbers:
  - One incoming number.
  - One outgoing number.
- Individual employee SIP extensions.

### Notifications

- Firebase Cloud Messaging (FCM) for mobile push notifications.

### Storage and Hosting

- Private S3-compatible storage for call recordings and documents.
- AWS or equivalent cloud hosting, prioritizing available free resources and existing AWS credits.

### Overall Architecture

```text
                    ORGANIZATION
                         |
          +--------------+--------------+
          |                             |
          v                             v
   FLUTTER MOBILE APP            REACT / NEXT.JS
      (Employees)              (Administrators)
          |                             |
          +--------------+--------------+
                         |
                         v
             CENTRALIZED BACKEND
               Node.js + Express
                         |
          +--------------+--------------+
          |              |              |
          v              v              v
       MongoDB        WebSockets      Asterisk
       Atlas          / Socket.IO      PBX
                                         |
                                         v
                               SIP/Telephony Provider
                                         |
                              +----------+----------+
                              |                     |
                         Incoming Number       Outgoing Number

          Firebase Cloud Messaging
                     |
                     v
              Flutter Application

          Private S3-Compatible Storage
                     |
                     v
                Call Recordings
```

The backend is the central communication and authorization layer. Both frontend applications must access organizational data through the backend rather than connecting directly to MongoDB Atlas.

## 3. User Roles and Responsibilities

### A. Super Admin

- Manage the entire organization.
- Create, manage and monitor multiple branches.
- Manage employees, departments, teams and permissions.
- Configure the single central telephony provider account.
- Manage the two organization-wide virtual numbers.
- Manage employee extensions and global CRM records.
- Access authorized call recordings.
- View consolidated organization-wide reports and analytics.

### B. Branch Admin

- Manage branch-specific employees and teams.
- Create employees and automatically generate unique extensions.
- Import leads through Excel/CSV files.
- Assign, distribute and reassign leads.
- Monitor branch calling activities and employee performance.
- Manage branch follow-ups and reports.
- Access recordings only when authorized.

### C. Team Leader

- Manage assigned team members and leads.
- Monitor employee calling activities.
- Track follow-ups and pending activities.
- Monitor team productivity and lead conversions.
- View team performance reports.

### D. Employee Mobile Application

- Individual employee login and dashboard.
- View assigned leads and customer information.
- Initiate manual calls and assigned-lead calls.
- Receive incoming-call alerts.
- Accept and decline incoming calls.
- Automatically record eligible calls through centralized telephony.
- Open call disposition after connected calls disconnect.
- Record customer interactions and call outcomes.
- Schedule and update follow-ups.
- View personal call history.
- Receive notifications and reminders.

## 4. Centralized Telephony Architecture

The organization must operate through a single centralized telephony infrastructure.

The entire organization shares:

- One central telephony provider account.
- One incoming virtual telephone number.
- One outgoing virtual telephone number.
- A unique extension for every employee.

Branches must not maintain separate telephony provider accounts or virtual telephone numbers.

Asterisk PBX is the proposed centralized PBX software. An external compatible SIP/telephony provider must supply the public telephone numbers and connectivity to ordinary telephone networks.

The PBX manages extensions, call routing, transfers, recording and call events.

All Flutter employees must use their assigned extensions through the centralized telephony architecture.

## 5. Complete Calling Workflow

### A. Outgoing Call Workflow

1. Employee logs into the Flutter application.
2. Employee selects an assigned lead/customer or enters a phone number manually.
3. Employee initiates an outgoing call.
4. The backend validates employee permissions and communicates with the centralized telephony infrastructure.
5. The PBX connects the employee extension to the customer through the central outgoing virtual number.
6. The system tracks ringing, connection, active call status and duration.
7. Eligible calls are recorded automatically.
8. When the call disconnects, the call details and recording metadata are saved.
9. The Flutter application automatically opens the Call Disposition screen after a connected call ends.
10. Employee records the customer interaction, outcome and notes.
11. Employee schedules a follow-up when necessary.
12. Call details, disposition and follow-up information are associated with the relevant customer and lead in MongoDB Atlas.

### B. Incoming Call Workflow

1. Customer calls the organization's central incoming virtual number.
2. The external telephony provider forwards the call to the centralized PBX.
3. The backend and PBX determine the appropriate employee, department, branch or routing queue.
4. The employee receives an incoming-call alert through the mobile application.
5. Employee accepts or declines the call.
6. The PBX connects accepted calls and records eligible conversations automatically.
7. Call status and duration are tracked.
8. When a connected call disconnects, the application automatically opens Call Disposition.
9. Employee records the customer interaction and schedules a follow-up when necessary.
10. Call details and related CRM information are saved in the centralized database.

Missed, declined and failed calls must also be recorded in call history. A disposition is required for connected calls; unconnected calls must be classified appropriately without requiring a normal customer conversation disposition.

## 6. CRM Module

The centralized CRM maintains:

- Customer database.
- Lead creation and management.
- Excel/CSV lead imports.
- Lead assignment, distribution and reassignment.
- Lead status and conversion tracking.
- Customer interaction history.
- Call and disposition history.
- Follow-up scheduling and completion tracking.

Every relevant call, disposition and follow-up must maintain its association with the appropriate employee, customer, lead and branch.

## 7. Call Recording and Security

- Eligible calls must be recorded automatically.
- Recording files must be stored in private and secure storage.
- Employees must never access call recordings.
- Super Admin and explicitly authorized administrators can access recordings according to their permissions.
- Team Leader access must also be explicitly authorized.
- Recording playback and downloads must be permission-checked by the backend.
- Recording access should be audited.
- Recording retention and applicable consent requirements must be defined.

Call history and recordings are separate resources. Employees can view their own call details without accessing the audio.

## 8. Notifications

The system must support:

- Incoming-call notifications.
- New lead assignment notifications.
- Follow-up reminders.
- Call completion notifications.
- Follow-up completion notifications.
- Important employee activity notifications.

Firebase Cloud Messaging will be used for background push notifications, while real-time events will update active application sessions.

## 9. Reports and Analytics

The organization web application must provide:

- Branch-wise performance reports.
- Employee-wise performance reports.
- Incoming and outgoing call reports.
- Answered, missed and failed call reports.
- Call duration reports.
- Lead conversion reports.
- Follow-up and productivity reports.
- Report exports in Excel, CSV and PDF.

## 10. Important Business Rules

1. Only the Super Admin can manage the central telephony provider account.
2. The organization must maintain exactly two central virtual telephone numbers.
3. All branches share the same central telephony infrastructure.
4. Branches must not create separate telephony provider accounts or numbers.
5. Every employee must have an individual login and unique extension.
6. Eligible calls must be recorded automatically.
7. Employees must not access call recordings.
8. Recording access is restricted to authorized administrators.
9. Call disposition opens automatically after connected calls disconnect.
10. Call details and follow-ups must be saved in the centralized CRM.
11. Branch-level data must remain isolated and secure.
12. Backend authorization must enforce all role and branch permissions.
13. Completed call events must be persisted even if an employee closes the mobile application.

---

# FLUTTER APPLICATION – BACKEND INTEGRATION PLAN

## 11. Current Flutter Project Structure

The existing Flutter application follows a feature-based folder architecture.

```text
lib/
|
|-- main.dart
|
|-- app/
|   |-- app.dart
|   |-- routes.dart
|
|-- core/
|   |-- constants/
|   |-- network/
|   |-- storage/
|   |-- theme/
|   |   |-- app_theme.dart
|   |-- utils/
|
|-- features/
|   |
|   |-- auth/
|   |   |-- screens/
|   |   |   |-- login_screen.dart
|   |   |-- widgets/
|   |
|   |-- calling/
|   |   |-- data/
|   |   |   |-- call_demo_data.dart
|   |   |   |-- call_disposition_demo_data.dart
|   |   |-- models/
|   |   |   |-- call_disposition_model.dart
|   |   |   |-- call_session_model.dart
|   |   |-- screens/
|   |   |   |-- calling_screen.dart
|   |   |   |-- call_disposition_screen.dart
|   |   |   |-- call_session_screen.dart
|   |   |-- widgets/
|   |
|   |-- call_history/
|   |   |-- data/
|   |   |   |-- call_history_demo_data.dart
|   |   |-- screens/
|   |   |   |-- call_history_detail_screen.dart
|   |   |   |-- call_history_screen.dart
|   |   |-- widgets/
|   |       |-- call_history_card.dart
|   |       |-- call_history_filter.dart
|   |       |-- call_status_badge.dart
|   |
|   |-- customers/
|   |   |-- screens/
|   |   |-- widgets/
|   |
|   |-- dashboard/
|   |   |-- data/
|   |   |   |-- dashboard_demo_data.dart
|   |   |-- screens/
|   |   |   |-- dashboard_screen.dart
|   |   |-- widgets/
|   |       |-- dashboard_header.dart
|   |       |-- quick_actions.dart
|   |       |-- recent_activities.dart
|   |       |-- summary_card.dart
|   |
|   |-- disposition/
|   |   |-- screens/
|   |   |-- widgets/
|   |
|   |-- follow_ups/
|   |   |-- data/
|   |   |   |-- follow_up_demo_data.dart
|   |   |-- models/
|   |   |   |-- follow_up_model.dart
|   |   |-- screens/
|   |   |   |-- follow_ups_screen.dart
|   |   |-- widgets/
|   |       |-- follow_up_card.dart
|   |       |-- follow_up_filter.dart
|   |
|   |-- leads/
|   |   |-- data/
|   |   |   |-- lead_demo_data.dart
|   |   |-- models/
|   |   |   |-- lead_model.dart
|   |   |-- screens/
|   |   |   |-- lead_details_screen.dart
|   |   |   |-- lead_list_screen.dart
|   |   |-- widgets/
|   |       |-- lead_card.dart
|   |       |-- lead_status_badge.dart
|   |
|   |-- notifications/
|   |   |-- data/
|   |   |   |-- notification_demo_data.dart
|   |   |-- models/
|   |   |   |-- notification_model.dart
|   |   |-- screens/
|   |   |   |-- notifications_screen.dart
|   |   |-- widgets/
|   |       |-- notification_card.dart
|   |       |-- notification_filter.dart
|   |
|   |-- profile/
|       |-- screens/
|       |-- widgets/
|
|-- models/
|   |-- dashboard_summary.dart
|   |-- recent_activity.dart
|
|-- services/
|
|-- shared/
    |-- components/
    |-- widgets/
```

## 12. Flutter Backend Integration Architecture

The Flutter application will communicate with the centralized Node.js and Express.js backend through a structured networking and data-access architecture.

The recommended architecture is:

```text
              FLUTTER UI / SCREENS
                       |
                       v
                REPOSITORY LAYER
                       |
                       v
              REMOTE DATA SOURCES
                       |
                       v
                API CLIENT LAYER
                       |
                       v
             NODE.JS + EXPRESS API
                       |
                       v
                  MONGODB
```

### Responsibilities of Each Layer

**1. UI Layer**

- Displays data to employees.
- Handles user interactions.
- Shows loading states, success messages and errors.
- Does not directly communicate with MongoDB or manage raw HTTP requests.

**2. Repository Layer**

- Provides data to the UI.
- Coordinates remote data sources.
- Handles data operations for individual application features.
- Provides a consistent interface between the UI and backend.

**3. Remote Data Source Layer**

- Calls the appropriate backend API endpoints.
- Sends requests and processes API responses.
- Handles feature-specific server communication.

**4. API Client Layer**

- Handles HTTP requests and responses.
- Adds authentication headers.
- Manages common API errors.
- Provides a centralized networking implementation.

**5. Storage Layer**

- Securely stores authentication tokens.
- Retrieves and clears tokens when required.
- Supports persistent authentication sessions.

## 13. Common Files to Create for Backend Integration

The following files are planned additions to the existing Flutter project.

### A. API Constants

New file:

```text
lib/core/constants/api_constants.dart
```

Responsibilities:

- Store backend base URL.
- Define API endpoint paths.
- Keep API configuration centralized.
- Avoid hardcoding backend URLs throughout the application.

### B. API Client

New file:

```text
lib/core/network/api_client.dart
```

Responsibilities:

- Send GET, POST, PUT, PATCH and DELETE requests as required.
- Add authentication headers.
- Process backend responses.
- Handle connection errors and HTTP errors.
- Centralize API communication.

### C. API Exception Handling

New file:

```text
lib/core/network/api_exception.dart
```

Responsibilities:

- Handle API-related exceptions.
- Manage server errors.
- Handle unauthorized responses.
- Provide meaningful errors to the UI.

### D. Secure Token Storage

New file:

```text
lib/core/storage/token_storage.dart
```

Responsibilities:

- Store JWT authentication tokens securely.
- Retrieve tokens during API requests.
- Remove authentication tokens during logout.
- Support persistent login sessions.

### E. Application Initialization

Existing files to review and modify when necessary:

```text
lib/main.dart
lib/app/app.dart
lib/app/routes.dart
```

Responsibilities:

- Initialize application-level services.
- Set up required dependencies.
- Handle authentication-based navigation.
- Configure the application startup flow.

### F. Package Dependencies

Existing file:

```text
pubspec.yaml
```

Potential dependencies will be selected according to the actual integration architecture.

Examples:

- HTTP client: `http` or `dio` (select one).
- Secure storage: `flutter_secure_storage`.
- Real-time communication: `socket_io_client` or another compatible WebSocket client.
- Firebase packages during the notification integration phase.

Dependencies must be added only when required by the implementation.

## 14. Feature-wise Backend Integration – Existing Files to Modify

The following is the preliminary Flutter file-impact plan. The final changes will depend on the actual backend API contracts, response formats and business logic.

### A. Authentication Module

Existing file to modify:

```text
lib/features/auth/screens/login_screen.dart
```

Required modifications:

- Replace demo login with real backend authentication.
- Send employee login credentials to the authentication API.
- Process authentication responses.
- Store JWT tokens securely.
- Handle invalid credentials and authentication errors.
- Maintain the authenticated employee session.

New files:

```text
lib/features/auth/
|
|-- data/
|   |-- auth_remote_data_source.dart
|   |-- auth_repository.dart
|
|-- models/
    |-- user_model.dart
    |-- auth_response_model.dart
```

### B. Dashboard Module

Existing files to modify:

```text
lib/features/dashboard/data/dashboard_demo_data.dart
lib/features/dashboard/screens/dashboard_screen.dart
lib/models/dashboard_summary.dart
lib/models/recent_activity.dart
```

Required modifications:

- Replace hardcoded dashboard information with backend data.
- Fetch employee-specific dashboard summaries.
- Fetch recent employee activities.
- Display actual lead and calling information.
- Handle loading, empty and error states.
- Add JSON conversion to models where required.

New files:

```text
lib/features/dashboard/data/
|
|-- dashboard_remote_data_source.dart
|-- dashboard_repository.dart
```

### C. Leads Module

Existing files to modify:

```text
lib/features/leads/data/lead_demo_data.dart
lib/features/leads/models/lead_model.dart
lib/features/leads/screens/lead_list_screen.dart
lib/features/leads/screens/lead_details_screen.dart
```

Required modifications:

- Fetch assigned leads from the backend.
- Display actual lead/customer information.
- Fetch individual lead details.
- Support permitted lead updates.
- Update lead status where the backend allows it.
- Maintain employee and branch associations.
- Handle loading, empty and error states.

New files:

```text
lib/features/leads/data/
|
|-- lead_remote_data_source.dart
|-- lead_repository.dart
```

### D. Calling and Call Disposition Module

Existing files to review and modify:

```text
lib/features/calling/data/call_demo_data.dart
lib/features/calling/data/call_disposition_demo_data.dart

lib/features/calling/models/call_session_model.dart
lib/features/calling/models/call_disposition_model.dart

lib/features/calling/screens/calling_screen.dart
lib/features/calling/screens/call_session_screen.dart
lib/features/calling/screens/call_disposition_screen.dart
```

Required modifications:

- Replace simulated call information with actual telephony call information.
- Integrate call initiation with the centralized calling architecture.
- Receive and process call-status updates.
- Maintain call session information.
- Save completed call details through backend APIs.
- Persist call disposition information.
- Maintain customer, lead, employee and branch associations.
- Open Call Disposition automatically after an eligible connected call ends.
- Handle missed, declined and failed calls without requiring a normal conversation disposition.

New files planned for backend communication:

```text
lib/features/calling/data/
|
|-- call_remote_data_source.dart
|-- call_repository.dart
```

Important:

The existing Calling and Call Disposition UI and completed workflows must be preserved wherever possible. Backend and telephony integration must not unnecessarily rewrite completed functionality.

### E. Follow-up Module

Existing files to modify:

```text
lib/features/follow_ups/data/follow_up_demo_data.dart
lib/features/follow_ups/models/follow_up_model.dart
lib/features/follow_ups/screens/follow_ups_screen.dart
```

Required modifications:

- Fetch follow-ups from the backend.
- Create follow-ups.
- Update follow-up details.
- Mark follow-ups as completed where permitted.
- Maintain associated employee, customer and lead information.
- Display actual follow-up dates and statuses.

Existing widgets:

```text
lib/features/follow_ups/widgets/follow_up_card.dart
lib/features/follow_ups/widgets/follow_up_filter.dart
```

These widgets should be preserved unless the backend data structure requires UI changes.

New files:

```text
lib/features/follow_ups/data/
|
|-- follow_up_remote_data_source.dart
|-- follow_up_repository.dart
```

### F. Call History Module

Existing files to modify:

```text
lib/features/call_history/data/call_history_demo_data.dart

lib/features/call_history/screens/call_history_screen.dart
lib/features/call_history/screens/call_history_detail_screen.dart
```

Required modifications:

- Fetch employee-specific call history.
- Display actual incoming and outgoing calls.
- Display answered, missed, declined and failed calls.
- Display actual call duration and timestamps.
- Display associated customer and lead information.
- Retrieve permitted call details from the backend.

Existing reusable widgets:

```text
lib/features/call_history/widgets/
|
|-- call_history_card.dart
|-- call_history_filter.dart
|-- call_status_badge.dart
```

Preserve these components unless changes are required by the actual API response structure.

New files:

```text
lib/features/call_history/data/
|
|-- call_history_remote_data_source.dart
|-- call_history_repository.dart
```

Important:

Employees may view their permitted call details and metadata. They must not access call recording files.

### G. Notifications Module

Existing files to modify:

```text
lib/features/notifications/data/notification_demo_data.dart
lib/features/notifications/models/notification_model.dart
lib/features/notifications/screens/notifications_screen.dart
```

Required modifications:

- Fetch notifications from the backend.
- Display actual employee notifications.
- Update notification read status.
- Support notification filtering.
- Maintain notification history.
- Integrate relevant notification navigation.

New files:

```text
lib/features/notifications/data/
|
|-- notification_remote_data_source.dart
|-- notification_repository.dart
```

Firebase Cloud Messaging integration will be handled separately in the notification phase.

## 15. Modules to Preserve During Backend Integration

The following completed UI components should be preserved wherever possible:

**Calling**

- `lib/features/calling/screens/calling_screen.dart`
- `lib/features/calling/screens/call_disposition_screen.dart`
- `lib/features/calling/screens/call_session_screen.dart`

**Dashboard**

- `lib/features/dashboard/widgets/dashboard_header.dart`
- `lib/features/dashboard/widgets/quick_actions.dart`
- `lib/features/dashboard/widgets/recent_activities.dart`
- `lib/features/dashboard/widgets/summary_card.dart`

**Follow-ups**

- `lib/features/follow_ups/widgets/follow_up_card.dart`
- `lib/features/follow_ups/widgets/follow_up_filter.dart`

**Call History**

- `lib/features/call_history/widgets/call_history_card.dart`
- `lib/features/call_history/widgets/call_history_filter.dart`
- `lib/features/call_history/widgets/call_status_badge.dart`

**Application**

- `lib/app/routes.dart`
- `lib/app/app.dart`
- `lib/core/theme/app_theme.dart`

These files should only be changed when the new integration requires it.

## 16. Backend Integration – Expected Communication Flow

```text
Flutter Screen
     |
     v
Feature Repository
     |
     v
Remote Data Source
     |
     v
Central API Client
     |
     v
Node.js / Express Backend
     |
     v
MongoDB Atlas
     |
     v
API Response
     |
     v
Repository
     |
     v
Flutter Screen Updated
```

All employee data must be retrieved and modified according to backend authorization rules.

The Flutter application must not implement its own branch or role authorization as a replacement for backend security. The backend remains responsible for enforcing permissions.

---

# ASTERISK CENTRALIZED TELEPHONY INTEGRATION

## 17. Telephony Integration Scope

The next major development phase after backend API integration is the implementation of real-world incoming and outgoing calls using the centralized Asterisk PBX architecture.

### Objectives

- Implement real incoming calls.
- Implement real outgoing calls.
- Connect employees through individual SIP extensions.
- Use the organization's single central incoming virtual number.
- Use the organization's single central outgoing virtual number.
- Receive real call-status updates.
- Handle incoming-call acceptance and rejection.
- Handle active call sessions.
- Track call duration.
- Support centralized automatic call recording.
- Persist call events and call metadata through the backend.
- Open Call Disposition after connected calls disconnect.

### Proposed Telephony Architecture

```text
            FLUTTER MOBILE APPLICATION
                       |
                       v
              CENTRALIZED BACKEND
                       |
                       v
                  ASTERISK PBX
                       |
               SIP / TELEPHONY
                    PROVIDER
                       |
                       v
                PUBLIC TELEPHONE
                    NETWORK
```

The actual Flutter-to-Asterisk communication method will be finalized according to the selected architecture.

Possible approaches include:

- SIP/WebRTC-based communication.
- Backend-mediated call control.
- A combination of backend call control and a compatible mobile SIP/WebRTC client.

The final design must account for incoming calls, background operation, authentication, call signaling and Android integration.

### Potential Flutter Files Involved

Existing files:

```text
lib/features/calling/screens/calling_screen.dart
lib/features/calling/screens/call_session_screen.dart
lib/features/calling/screens/call_disposition_screen.dart
lib/features/calling/models/call_session_model.dart
lib/features/calling/data/call_repository.dart
```

Potential new files, depending on the selected telephony architecture:

```text
lib/features/calling/telephony/
|
|-- asterisk_call_service.dart
|-- sip_connection_service.dart
|-- call_event_handler.dart
|-- incoming_call_handler.dart
```

Not every proposed file is necessarily required. The final architecture must be selected before creating these files.

### Android Integration

Potential native Android files requiring changes:

```text
android/app/src/main/AndroidManifest.xml
android/app/build.gradle.kts
android/app/src/main/kotlin/com/example/my_connect_mobile/MainActivity.kt
```

These may require updates for permissions, background execution, notifications and any native telephony integrations.

Only the necessary platform configuration should be changed.

### Telephony Cost Constraints

- Asterisk PBX software is free and open source.
- External SIP trunks, public telephone numbers and ordinary telephone-network call usage may involve charges.
- No paid telephony provider or billable service should be activated without explicit approval.
- Development must prioritize free options and resources covered by the available AWS credits.

The goal is to implement the free Asterisk software infrastructure while separately evaluating the unavoidable costs of public telephone connectivity.

---

# FIREBASE CLOUD MESSAGING INTEGRATION

## 18. Firebase Push Notification Scope

After backend and telephony integration, Firebase Cloud Messaging will be integrated for real mobile push notifications.

### Objectives

- Register employee mobile devices.
- Generate and retrieve FCM device tokens.
- Send device tokens to the centralized backend.
- Receive foreground notifications.
- Receive background notifications.
- Handle notification taps.
- Navigate employees to relevant application screens.
- Support incoming-call alerts.
- Support new lead assignment notifications.
- Support follow-up reminders.
- Support important employee activity notifications.

### Potential Flutter Files Involved

Existing files:

```text
lib/main.dart
lib/features/notifications/models/notification_model.dart
lib/features/notifications/screens/notifications_screen.dart
lib/features/notifications/data/notification_repository.dart
```

New file:

```text
lib/services/push_notification_service.dart
```

Responsibilities:

- Initialize Firebase Messaging.
- Request notification permissions where required.
- Retrieve FCM device tokens.
- Handle token refresh.
- Register device tokens with the backend.
- Handle foreground and background notifications.
- Handle notification interactions.

### Potential Android Files

```text
android/app/google-services.json
android/app/build.gradle.kts
android/build.gradle.kts
android/app/src/main/AndroidManifest.xml
```

The exact Gradle configuration and files to update will depend on the existing Flutter and Android Gradle plugin setup.

Firebase configuration should be generated for the actual application rather than copied from an unrelated project.

### Push Notification Architecture

```text
       NODE.JS / EXPRESS BACKEND
                    |
                    v
        FIREBASE CLOUD MESSAGING
                    |
                    v
          EMPLOYEE MOBILE DEVICE
                    |
                    v
          FLUTTER APPLICATION
                    |
                    v
           NOTIFICATION SCREEN
```

The backend will maintain device-token registration and determine which employees should receive notifications.

Firebase Cloud Messaging is planned as the push delivery service. Any related Firebase services or deployment costs must be evaluated separately before activation.

---

# DEVELOPMENT PLAN AND IMPLEMENTATION ORDER

19. Overall Development Phases

Phase 1 – Flutter Employee Mobile Prototype

Status: COMPLETED

Implemented features:

✅ Employee Login UI.

✅ Dashboard UI.

✅ Lead Management UI.

✅ Lead Details.

✅ Simulated Calling.

✅ Call Disposition integrated into Calling.

✅ Follow-up Management.

✅ Call History.

⚠️ In-app Notifications – demo implementation, verification pending.

Validation:

✅ Flutter analysis completed successfully.

✅ All 7 Flutter tests passed.

✅ Call Disposition tested on a physical vivo device.

Prototype data is currently stored using in-memory demo storage where applicable.

Phase 2 – Backend API Integration Preparation

Status: PLANNED

⬜ Obtain backend API documentation from the teammate.

⬜ Identify API endpoints for each mobile module.

⬜ Understand request and response formats.

⬜ Understand JWT authentication and token handling.

⬜ Identify required employee and branch information.

⬜ Identify backend error formats.

⬜ Understand pagination and filtering requirements.

⬜ Identify WebSocket/Socket.IO event names and payload formats.

⬜ Map Flutter models to backend data structures.

Phase 3 – Flutter Common API Infrastructure

Status: PLANNED

⬜ Configure backend base URL.

⬜ Implement centralized API client.

⬜ Implement HTTP request and response handling.

⬜ Implement authentication headers.

⬜ Implement common exception handling.

⬜ Implement secure token storage.

⬜ Configure application-level dependencies.

Phase 4 – Authentication Integration

Status: PLANNED

⬜ Connect employee login API.

⬜ Store authentication tokens securely.

⬜ Handle authentication errors.

⬜ Implement persistent login sessions.

⬜ Implement backend-connected logout.

⬜ Handle unauthorized API responses.

Phase 5 – Dashboard and Leads Integration

Status: PLANNED

⬜ Replace dashboard demo data.

⬜ Fetch employee dashboard information.

⬜ Fetch assigned leads.

⬜ Fetch individual lead details.

⬜ Integrate permitted lead updates.

⬜ Handle backend loading and error states.

Phase 6 – Follow-up Integration

Status: PLANNED

⬜ Fetch backend follow-ups.

⬜ Create follow-ups through the backend.

⬜ Update follow-ups.

⬜ Complete follow-ups.

⬜ Synchronize follow-up statuses.

Phase 7 – Calling and Call Disposition Backend Integration

Status: PLANNED

⬜ Connect call-related backend APIs.

⬜ Integrate call metadata.

⬜ Save call completion events.

⬜ Persist call disposition.

⬜ Associate calls with customers and leads.

⬜ Preserve automatic post-call disposition workflow.

⬜ Support failed, missed and declined call classifications.

Phase 8 – Call History Integration

Status: PLANNED

⬜ Fetch real call history.

⬜ Display actual call statuses.

⬜ Display call duration and timestamps.

⬜ Display related customer and lead information.

⬜ Preserve employee recording-access restrictions.

Phase 9 – Notifications Backend Integration

Status: PLANNED

⬜ Fetch actual notifications.

⬜ Update notification read status.

⬜ Synchronize notification information.

⬜ Integrate notification navigation.

Phase 10 – Asterisk Telephony Integration

Status: PLANNED

⬜ Set up centralized Asterisk PBX.

⬜ Configure employee extensions.

⬜ Finalize Flutter-to-Asterisk communication architecture.

⬜ Implement real outgoing calls.

⬜ Implement real incoming calls.

⬜ Implement call acceptance and rejection.

⬜ Handle real-time call-status events.

⬜ Configure automatic eligible call recording.

⬜ Integrate call completion with disposition.

⬜ Persist telephony events through the backend.

Phase 11 – Firebase Cloud Messaging Integration

Status: PLANNED

⬜ Configure Firebase project.

⬜ Integrate Firebase into Flutter.

⬜ Implement FCM token registration.

⬜ Register device tokens with the backend.

⬜ Handle foreground push notifications.

⬜ Handle background push notifications.

⬜ Implement notification navigation.

⬜ Integrate incoming-call alerts and follow-up reminders.

Phase 12 – Integration Testing

Status: PLANNED

⬜ Test employee authentication.

⬜ Test API communication.

⬜ Test dashboard data.

⬜ Test lead management.

⬜ Test follow-up operations.

⬜ Test call disposition persistence.

⬜ Test call history.

⬜ Test real incoming calls.

⬜ Test real outgoing calls.

⬜ Test call-status updates.

⬜ Test automatic recording workflow.

⬜ Test FCM notifications.

⬜ Test foreground and background application behavior.

⬜ Test backend authorization and branch isolation.

Phase 13 – Final Validation

Status: PLANNED

⬜ Run flutter pub get.

⬜ Run flutter analyze.

⬜ Run flutter test.

⬜ Test on a physical Android device.

⬜ Validate complete end-to-end workflows.

## 20. Backend API Documentation Required Before Integration

The backend is being developed by the teammate. Before integrating individual Flutter modules, the following information must be obtained.

| Required Information | Purpose |
|---|---|
| Backend Base URL | Connect Flutter to the backend. |
| Authentication Endpoints | Implement login and logout. |
| JWT Token Response | Implement secure authentication. |
| Employee Profile API | Retrieve logged-in employee details. |
| Dashboard APIs | Retrieve employee dashboard information. |
| Lead APIs | Fetch and update assigned leads. |
| Customer APIs | Retrieve associated customer information. |
| Follow-up APIs | Create and update follow-ups. |
| Calling APIs | Initiate and control calls as supported by the backend. |
| Call History APIs | Fetch employee call history. |
| Disposition APIs | Save call outcomes and notes. |
| Notification APIs | Retrieve notifications and read status. |
| WebSocket Events | Receive real-time call and application updates. |
| FCM Token API | Register employee device tokens. |
| Error Response Format | Handle backend errors correctly. |
| Pagination and Filtering | Implement large data lists efficiently. |

### Required API Examples

For each endpoint, the following information should be documented:

- Endpoint URL.
- HTTP method.
- Authentication requirement.
- Request parameters.
- Request body.
- Example success response.
- Example error response.
- Authorization requirements.

Flutter integration must be implemented using the actual backend API contracts rather than assumed endpoint names or invented response formats.

---

## 21. Development and Testing Guidelines

The following workflow must be followed for every new implementation or integration:

1. Understand the feature requirements.
2. Identify the existing module architecture.
3. Decide which files must be created or modified.
4. Explain the responsibility of each new file.
5. Explain file dependencies and integration flow.
6. Implement the required code.
7. Integrate the implementation with existing modules.
8. Run `flutter analyze`.
9. Run `flutter test`.
10. Test the functionality on a physical Android device.

### Important Development Rules

- Do not unnecessarily modify completed modules.
- Do not rewrite existing UI without a genuine requirement.
- Do not introduce unnecessary dependencies.
- Do not directly connect Flutter to MongoDB Atlas.
- All business data operations must go through the centralized backend.
- Store authentication tokens securely.
- Handle API errors and network failures.
- Follow backend authorization and branch-isolation rules.
- Do not store important business data only in local in-memory storage.
- Persist call events and dispositions through the backend.
- Do not expose private call recordings to employees.
- Do not activate paid telephony or cloud resources without explicit approval.
- Keep existing application tests passing after changes.

---

## 22. Project Development and Team Responsibilities

### Employee Mobile Application – Flutter

The employee mobile UI prototype has been developed and pushed to GitHub.

Repository:

```text
https://github.com/NAVODIT-NAGARAJAN/My_connect_app
```

The current implementation includes simulated calling and in-memory demonstration data.

The next Flutter development responsibilities include:

- Integration with the centralized backend.
- Real employee authentication.
- Backend-driven dashboard and CRM data.
- Backend-driven follow-up management.
- Call disposition persistence.
- Call history synchronization.
- Asterisk-based incoming and outgoing telephony integration.
- Firebase push notification integration.
- Final mobile testing and validation.

### Organization Web Application, Backend and Database – Teammate

The teammate is responsible for:

- React.js / Next.js organization web application.
- Node.js and Express.js backend.
- MongoDB Atlas database.
- Authentication and role-based access.
- Organization, branch and employee management.
- CRM and calling-related APIs.

The Flutter application will consume the backend APIs provided by the teammate.

### Centralized Telephony and Real-time Calling – Current Next Development Scope

The next development scope is to integrate real-world centralized incoming/outgoing calling using the proposed Asterisk PBX architecture and a compatible external telephony provider.

This includes:

- Centralized PBX configuration.
- Employee SIP extensions.
- Incoming and outgoing call handling.
- Call routing.
- Call-status communication.
- Call transfers where required.
- Automatic eligible call recording.
- Integration with the teammate's centralized backend.
- Mobile call event handling.

### Notification Integration

The notification integration scope includes:

- Firebase Cloud Messaging.
- Employee device registration.
- FCM token management.
- Foreground and background push notifications.
- Incoming-call alerts.
- Lead assignment notifications.
- Follow-up reminders.

---

## 23. Cost and Deployment Constraints

Development must prioritize free and open-source software and services or resources covered by the available $100 AWS credits.

- Asterisk will be evaluated as the free, open-source PBX software.
- External SIP trunk connectivity and public telephone numbers must be evaluated separately.
- Public telephone-network calls may involve provider charges.
- Firebase Cloud Messaging will be evaluated for the planned push notification requirements.
- Hosting, storage and networking must prioritize available free resources and AWS credits.
- No claim of permanently free public telephone numbers or ordinary mobile-network calling should be made without provider verification.
- No billable cloud or telephony services should be activated without explicit approval.
- Resource usage and possible charges must be checked before deployment.

---

## 24. Expected Final Deliverable

A functional, cloud-based, multi-branch Enterprise Tele-calling ERP and CRM platform demonstrating:

- Role-based organization web application.
- Employee Flutter mobile application.
- Centralized backend and MongoDB Atlas database.
- Multi-branch and employee management.
- Lead assignment and CRM functionality.
- Centralized telephony with exactly two shared virtual numbers.
- Employee extension-based incoming and outgoing calls.
- Automatic eligible call recording.
- Automatic post-call disposition.
- Customer interaction history and follow-up management.
- Secure call history and administrator-only recording access.
- Background notifications.
- Branch-wise and employee-wise reports.
- Secure role-based access and branch-level data isolation.

## 25. Final Goal

Build one centralized enterprise platform in which the organization manages all branches, employees, CRM activities and telephony operations, while employees use a single Flutter application to manage their customer interactions and calling activities.

The Flutter application, organization web application, centralized backend, MongoDB Atlas, Asterisk PBX and Firebase Cloud Messaging must work together as one integrated enterprise platform.