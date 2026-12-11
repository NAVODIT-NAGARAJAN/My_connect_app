import 'employee_profile.dart';

class AuthSession {
  final String token;
  final EmployeeProfile employee;

  const AuthSession({
    required this.token,
    required this.employee,
  });
}
