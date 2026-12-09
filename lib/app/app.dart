
import 'package:material_ui/material_ui.dart';

import '../core/theme/app_theme.dart';
import 'routes.dart';

class MyConnectApp extends StatelessWidget {
  const MyConnectApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'MY CONNECT',

      debugShowCheckedModeBanner: false,

      theme: AppTheme.lightTheme,

      initialRoute: AppRoutes.login,

      routes: AppRoutes.routes,
    );
  }
}
