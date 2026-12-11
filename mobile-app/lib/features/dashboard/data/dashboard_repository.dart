import '../../../core/constants/api_constants.dart';
import '../../../core/network/api_client.dart';
import '../../auth/models/employee_profile.dart';
import '../models/dashboard_report.dart';

class DashboardRepository {
  final ApiClient _apiClient;

  DashboardRepository({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient();

  Future<DashboardReport> fetchOverview({
    required EmployeeProfile employee,
    DateTime? from,
    DateTime? to,
  }) async {
    final queryParameters = <String, String>{
      if (employee.organizationId != null) 'organizationId': employee.organizationId!,
      if (from != null) 'from': from.toUtc().toIso8601String(),
      if (to != null) 'to': to.toUtc().toIso8601String(),
    };

    final response = await _apiClient.get(
      ApiConstants.reportsOverviewPath,
      queryParameters: queryParameters,
    );
    final report = response['report'];
    if (report is! Map) {
      throw const FormatException('The dashboard response is missing report data.');
    }
    return DashboardReport.fromJson(
      Map<String, dynamic>.from(report),
      employee,
    );
  }
}