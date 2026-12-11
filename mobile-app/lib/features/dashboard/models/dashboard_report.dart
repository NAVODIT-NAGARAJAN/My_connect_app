import '../../../models/dashboard_summary.dart';
import '../../../models/recent_activity.dart';
import '../../auth/models/employee_profile.dart';

class DashboardReport {
  final int leads;
  final int calls;
  final int answeredCalls;
  final int missedCalls;
  final int followUpsDue;
  final EmployeeProfile employee;

  const DashboardReport({
    required this.leads,
    required this.calls,
    required this.answeredCalls,
    required this.missedCalls,
    required this.followUpsDue,
    required this.employee,
  });

  factory DashboardReport.fromJson(
    Map<String, dynamic> json,
    EmployeeProfile employee,
  ) {
    final totals = json['totals'];
    if (totals is! Map) {
      throw const FormatException('The dashboard response is missing totals.');
    }
    final values = Map<String, dynamic>.from(totals);
    return DashboardReport(
      leads: _intValue(values['leads']),
      calls: _intValue(values['calls']),
      answeredCalls: _intValue(values['answeredCalls']),
      missedCalls: _intValue(values['missedCalls']),
      followUpsDue: _intValue(values['followUpsDue']),
      employee: employee,
    );
  }

  DashboardSummary toSummary() {
    return DashboardSummary(
      employeeName: employee.name,
      employeeId: employee.employeeId,
      extension: 'Unavailable',
      assignedLeads: leads,
      totalCalls: calls,
      answeredCalls: answeredCalls,
      missedCalls: missedCalls,
      pendingFollowUps: followUpsDue,
    );
  }

  List<RecentActivity> get recentActivities => const [];

  static int _intValue(Object? value) {
    return value is num ? value.toInt() : 0;
  }
}
