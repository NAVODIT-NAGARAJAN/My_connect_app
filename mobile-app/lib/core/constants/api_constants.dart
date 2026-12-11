/// Runtime API configuration for the employee mobile application.
///
/// Override the URL per target without changing source code, for example:
///
/// flutter run --dart-define=API_BASE_URL=http://10.0.0.25:3000
///
/// Android emulator uses 10.0.2.2 to reach the host machine. A physical
/// device must use the computer's reachable LAN address or a deployed HTTPS
/// endpoint.
class ApiConstants {
  const ApiConstants._();

  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000',
  );

  static const Duration requestTimeout = Duration(seconds: 20);

  static const String loginPath = '/api/auth/login';
  static const String mePath = '/api/auth/me';
  static const String organizationPath = '/api/auth/me/organization';
  static const String profilePath = '/api/employee/profile';
  static const String reportsOverviewPath = '/api/reports/overview';
  static const String leadsPath = '/api/leads';
  static const String customersPath = '/api/customers';
  static const String followUpsPath = '/api/follow-ups';
  static const String callLogsPath = '/api/call-logs';
}
