
class DashboardSummary {
  // Employee information
  final String employeeName;
  final String employeeId;
  final String extension;

  // Dashboard statistics
  final int assignedLeads;
  final int totalCalls;
  final int answeredCalls;
  final int missedCalls;
  final int pendingFollowUps;

  // Constructor
  const DashboardSummary({
    required this.employeeName,
    required this.employeeId,
    required this.extension,
    required this.assignedLeads,
    required this.totalCalls,
    required this.answeredCalls,
    required this.missedCalls,
    required this.pendingFollowUps,
  });

  int get callsToday => totalCalls;
}
