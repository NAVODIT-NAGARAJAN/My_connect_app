
import '../../../models/dashboard_summary.dart';
import '../../../models/recent_activity.dart';

class DashboardDemoData {
  // Employee dashboard statistics
  static const DashboardSummary summary = DashboardSummary(
    employeeName: 'Navodit',
    employeeId: 'EMP001',
    extension: '101',
    assignedLeads: 25,
    incomingCalls: 8,
    outgoingCalls: 10,
    pendingFollowUps: 6,
    completedFollowUps: 4,
  );

  // Recent customer activities
  static const List<RecentActivity> recentActivities = [
    RecentActivity(
      customerName: 'Arun Kumar',
      activityType: RecentActivityType.outgoingCall,
      details: 'Interested',
      timeLabel: '10:45 AM',
    ),

    RecentActivity(
      customerName: 'Priya S',
      activityType: RecentActivityType.incomingCall,
      details: 'Completed',
      timeLabel: '10:20 AM',
    ),

    RecentActivity(
      customerName: 'Rahul M',
      activityType: RecentActivityType.followUp,
      details: 'Scheduled',
      timeLabel: '9:50 AM',
    ),
  ];
}
