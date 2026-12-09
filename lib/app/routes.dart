
import 'package:material_ui/material_ui.dart';

import '../features/auth/screens/login_screen.dart';
import '../features/dashboard/screens/dashboard_screen.dart';
import '../features/leads/screens/lead_list_screen.dart';

class AppRoutes {
  // Route names
  static const String login = '/login';
  static const String dashboard = '/dashboard';
  static const String leads = '/leads';

  // Registered application screens
  static final Map<String, WidgetBuilder> routes = {
    login: (context) => const LoginScreen(),
    dashboard: (context) => const DashboardScreen(),
    leads: (context) => const LeadListScreen(),
  };
}
