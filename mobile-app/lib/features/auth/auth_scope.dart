import 'package:material_ui/material_ui.dart';

import 'data/auth_session_controller.dart';

class AuthScope extends InheritedNotifier<AuthSessionController> {
  final AuthSessionController controller;

  const AuthScope({
    super.key,
    required this.controller,
    required super.child,
  }) : super(notifier: controller);

  static AuthSessionController of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AuthScope>();
    assert(scope != null, 'AuthScope is missing above this context.');
    return scope!.controller;
  }
}
