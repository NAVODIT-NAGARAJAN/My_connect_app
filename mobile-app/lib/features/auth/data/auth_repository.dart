import '../../../core/constants/api_constants.dart';
import '../../../core/network/api_client.dart';
import '../../../core/storage/token_storage.dart';
import '../models/auth_session.dart';
import '../models/employee_profile.dart';

class AuthRepository {
  final TokenStorage _tokenStorage;
  late final ApiClient _apiClient;

  AuthRepository({
    ApiClient? apiClient,
    TokenStorage? tokenStorage,
  }) : _tokenStorage = tokenStorage ?? const TokenStorage() {
    _apiClient = apiClient ??
        ApiClient(
          tokenStorage: _tokenStorage,
          onUnauthorized: _tokenStorage.clearToken,
        );
  }

  Future<AuthSession> login({
    required String employeeId,
    required String password,
    String? organizationCode,
  }) async {
    final response = await _apiClient.post(
      ApiConstants.loginPath,
      body: {
        'employeeId': employeeId.trim(),
        'password': password,
        if (organizationCode != null && organizationCode.trim().isNotEmpty)
          'organizationCode': organizationCode.trim(),
      },
    );

    final token = response['token'];
    final employee = response['employee'];
    if (token is! String || token.isEmpty || employee is! Map) {
      throw const FormatException('The login response is missing required data.');
    }

    final session = AuthSession(
      token: token,
      employee: EmployeeProfile.fromJson(
        Map<String, dynamic>.from(employee),
      ),
    );
    await _tokenStorage.writeToken(session.token);
    return session;
  }

  Future<EmployeeProfile> restoreSession() async {
    final response = await _apiClient.get(ApiConstants.mePath);
    final user = response['user'];
    if (user is! Map) {
      throw const FormatException('The profile response is missing user data.');
    }
    return EmployeeProfile.fromJson(Map<String, dynamic>.from(user));
  }

  Future<void> logout() => _tokenStorage.clearToken();

  Future<bool> hasStoredToken() async {
    final token = await _tokenStorage.readToken();
    return token != null && token.isNotEmpty;
  }
}
