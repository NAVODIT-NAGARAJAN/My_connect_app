
# MY CONNECT – Employee Mobile Application

MY CONNECT is a Flutter-based employee mobile application for an enterprise telecalling ERP and CRM platform.

## Current Prototype Features

- Employee Login
- Employee Dashboard
- Lead Management
- Simulated Incoming and Outgoing Calls
- Call Disposition
- Follow-up Management
- Call History
- In-app Notifications

## Important Prototype Limitations

- Calling is currently simulated. No real telephone calls are connected.
- Incoming calls are manually simulated inside the application.
- Notifications are demo notifications, not background push notifications.
- Application data is currently stored using in-memory demo storage.
- Backend and cloud telephony integrations are planned for future development.

## Planned Technology Stack

- Mobile Application: Flutter
- Backend: Node.js and Express.js
- Database: MongoDB Atlas
- Push Notifications: Firebase Cloud Messaging
- Cloud Telephony: To be finalized

## Getting Started

### Prerequisites

- Flutter SDK
- Android Studio or VS Code
- Android device or emulator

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

## Validation

Run Flutter analysis:

```bash
flutter analyze
```

Run Flutter tests:

```bash
flutter test
```

## Project Status

Flutter employee mobile prototype completed.

Backend, real-world telephony and push notification integration are planned next.
