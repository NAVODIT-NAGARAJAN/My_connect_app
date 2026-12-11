import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/network/realtime_client.dart';
import '../models/employee_profile.dart';
import 'auth_repository.dart';

class AuthSessionController extends ChangeNotifier {
  final AuthRepository repository;
  final RealtimeClient realtimeClient;
  StreamSubscription<String>? _revokedSubscription;

  EmployeeProfile? employee;
  bool isLoading = false;
  String? errorMessage;

  AuthSessionController({
    AuthRepository? repository,
    RealtimeClient? realtimeClient,
  })  : repository = repository ?? AuthRepository(),
        realtimeClient = realtimeClient ?? RealtimeClient() {
    _revokedSubscription = this.realtimeClient.sessionRevoked.listen((_) {
      unawaited(logout());
    });
  }

  bool get isAuthenticated => employee != null;

  Future<void> restore() async {
    if (!await repository.hasStoredToken()) return;

    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      employee = await repository.restoreSession();
      unawaited(realtimeClient.connect());
    } on ApiException catch (error) {
      if (error.isUnauthorized) {
        await logout();
      } else {
        errorMessage = error.message;
      }
    } on FormatException {
      errorMessage = 'The server returned an invalid profile response.';
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> login({
    required String employeeId,
    required String password,
    String? organizationCode,
  }) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final session = await repository.login(
        employeeId: employeeId,
        password: password,
        organizationCode: organizationCode,
      );
      employee = session.employee;
      unawaited(realtimeClient.connect());
      return true;
    } on ApiException catch (error) {
      errorMessage = error.message;
    } on FormatException {
      errorMessage = 'The server returned an invalid login response.';
    } finally {
      isLoading = false;
      notifyListeners();
    }
    return false;
  }

  @override
  void dispose() {
    _revokedSubscription?.cancel();
    unawaited(realtimeClient.dispose());
    super.dispose();
  }

  Future<void> logout() async {
    await realtimeClient.disconnect();
    await repository.logout();
    employee = null;
    errorMessage = null;
    notifyListeners();
  }
}
