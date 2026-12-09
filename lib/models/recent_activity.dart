
enum RecentActivityType {
  incomingCall,
  outgoingCall,
  followUp,
}

class RecentActivity {
  final String customerName;
  final RecentActivityType activityType;
  final String details;
  final String timeLabel;

  const RecentActivity({
    required this.customerName,
    required this.activityType,
    required this.details,
    required this.timeLabel,
  });
}
