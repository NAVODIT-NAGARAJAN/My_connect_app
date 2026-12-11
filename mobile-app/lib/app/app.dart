import 'dart:async';

import 'package:material_ui/material_ui.dart';
import '../core/theme/app_theme.dart';
import '../features/auth/auth_scope.dart';
import '../features/auth/data/auth_session_controller.dart';
import '../features/auth/screens/login_screen.dart';
import '../features/dashboard/data/dashboard_repository.dart';
import '../features/dashboard/screens/dashboard_screen.dart';
import '../features/leads/data/lead_repository.dart';
import '../features/leads/screens/lead_list_screen.dart';
import '../features/call_history/data/call_history_repository.dart';
import '../features/follow_ups/data/follow_up_repository.dart';
import 'routes.dart';

class MyConnectApp extends StatefulWidget {
  final AuthSessionController? authController;
  final DashboardRepository? dashboardRepository;
  final LeadRepository? leadRepository;
  final CallHistoryRepository? callHistoryRepository;
  final FollowUpRepository? followUpRepository;

  const MyConnectApp({
    super.key,
    this.authController,
    this.dashboardRepository,
    this.leadRepository,
    this.callHistoryRepository,
    this.followUpRepository,
  });

  @override
  State<MyConnectApp> createState() => _MyConnectAppState();
}

class _MyConnectAppState extends State<MyConnectApp> {
  late final AuthSessionController _authController;

  @override
  void initState() {
    super.initState();
    _authController = widget.authController ?? AuthSessionController();
    unawaited(_authController.restore());
  }

  @override
  Widget build(BuildContext context) {
    return AuthScope(
      controller: _authController,
      child: MaterialApp(
        title: 'MY CONNECT',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.lightTheme,
        home: _AuthGate(
          dashboardRepository: widget.dashboardRepository,
          leadRepository: widget.leadRepository,
          callHistoryRepository: widget.callHistoryRepository,
          followUpRepository: widget.followUpRepository,
        ),
        onGenerateRoute: (settings) {
          if (settings.name == AppRoutes.leads) {
            return MaterialPageRoute(
              builder: (_) => LeadListScreen(repository: widget.leadRepository),
              settings: settings,
            );
          }
          return null;
        },
        routes: {
          for (final entry in AppRoutes.routes.entries)
            if (entry.key != AppRoutes.leads) entry.key: entry.value,
        },
      ),
    );
  }
}

class _AuthGate extends StatelessWidget {
  final DashboardRepository? dashboardRepository;
  final LeadRepository? leadRepository;
  final CallHistoryRepository? callHistoryRepository;
  final FollowUpRepository? followUpRepository;

  const _AuthGate({
    this.dashboardRepository,
    this.leadRepository,
    this.callHistoryRepository,
    this.followUpRepository,
  });

  @override
  Widget build(BuildContext context) {
    final auth = AuthScope.of(context);

    if (auth.isLoading && !auth.isAuthenticated) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    return auth.isAuthenticated
        ? DashboardScreen(
            repository: dashboardRepository,
            callHistoryRepository: callHistoryRepository,
          )
        : const LoginScreen();
  }
}
