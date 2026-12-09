
enum EmployeeNotificationType {
  leadAssigned,
  incomingCall,
  followUpReminder,
  callCompleted,
  followUpCompleted,
}

class EmployeeNotificationModel {
  final String id;
  final String title;
  final String message;
  final EmployeeNotificationType type;
  final DateTime createdAt;
  final bool isRead;
  final String? relatedId;

  const EmployeeNotificationModel({
    required this.id,
    required this.title,
    required this.message,
    required this.type,
    required this.createdAt,
    this.isRead = false,
    this.relatedId,
  });

  // Creates an updated notification.
  EmployeeNotificationModel copyWith({
    bool? isRead,
  }) {
    return EmployeeNotificationModel(
      id: id,
      title: title,
      message: message,
      type: type,
      createdAt: createdAt,
      isRead: isRead ?? this.isRead,
      relatedId: relatedId,
    );
  }
}
