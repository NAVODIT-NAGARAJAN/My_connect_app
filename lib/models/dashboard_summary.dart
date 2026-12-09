
class DashboardSummary {
  // Employee information
  final String employeeName;
  final String employeeId;
  final String extension;

  // Dashboard statistics
  final int assignedLeads;
  final int incomingCalls;
  final int outgoingCalls;
  final int pendingFollowUps;
  final int completedFollowUps;

  // Constructor
  const DashboardSummary({
    required this.employeeName,
    required this.employeeId,
    required this.extension,
    required this.assignedLeads,
    required this.incomingCalls,
    required this.outgoingCalls,
    required this.pendingFollowUps,
    required this.completedFollowUps,
  });

  // Calculate total calls for today
  int get callsToday => incomingCalls + outgoingCalls;
}
