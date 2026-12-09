
import '../models/notification_model.dart';

class NotificationDemoData {
  const NotificationDemoData._();

  // Temporary notification storage.
  static final List<EmployeeNotificationModel> _notifications = [
    EmployeeNotificationModel(
      id: 'NOTIF-001',
      title: 'New Lead Assigned',
      message: 'A new customer lead has been assigned to you.',
      type: EmployeeNotificationType.leadAssigned,
      createdAt: DateTime.now().subtract(
        const Duration(minutes: 10),
      ),
    ),

    EmployeeNotificationModel(
      id: 'NOTIF-002',
      title: 'Follow-up Reminder',
      message: 'You have a scheduled customer follow-up.',
      type: EmployeeNotificationType.followUpReminder,
      createdAt: DateTime.now().subtract(
        const Duration(minutes: 30),
      ),
    ),

    EmployeeNotificationModel(
      id: 'NOTIF-003',
      title: 'Incoming Call',
      message: 'You have an incoming call notification.',
      type: EmployeeNotificationType.incomingCall,
      createdAt: DateTime.now().subtract(
        const Duration(hours: 1),
      ),
    ),

    EmployeeNotificationModel(
      id: 'NOTIF-004',
      title: 'Call Completed',
      message: 'Your previous customer call was completed.',
      type: EmployeeNotificationType.callCompleted,
      createdAt: DateTime.now().subtract(
        const Duration(hours: 3),
      ),
      isRead: true,
    ),

    EmployeeNotificationModel(
      id: 'NOTIF-005',
      title: 'Follow-up Completed',
      message: 'Your scheduled follow-up has been completed.',
      type: EmployeeNotificationType.followUpCompleted,
      createdAt: DateTime.now().subtract(
        const Duration(days: 1),
      ),
      isRead: true,
    ),
  ];

  // Returns notifications sorted newest first.
  static List<EmployeeNotificationModel> get notifications {
    final sortedNotifications = [..._notifications]
      ..sort(
        (a, b) => b.createdAt.compareTo(a.createdAt),
      );

    return List.unmodifiable(sortedNotifications);
  }

  // Returns the total unread notification count.
  static int get unreadCount {
    return _notifications
        .where((notification) => !notification.isRead)
        .length;
  }

  // Adds a new notification.
  static EmployeeNotificationModel addNotification({
    required String title,
    required String message,
    required EmployeeNotificationType type,
    String? relatedId,
  }) {
    final notification = EmployeeNotificationModel(
      id: 'NOTIF-${DateTime.now().microsecondsSinceEpoch}',
      title: title,
      message: message,
      type: type,
      createdAt: DateTime.now(),
      relatedId: relatedId,
    );

    _notifications.add(notification);

    return notification;
  }

  // Finds a notification by ID.
  static EmployeeNotificationModel? getNotificationById(
    String id,
  ) {
    for (final notification in _notifications) {
      if (notification.id == id) {
        return notification;
      }
    }

    return null;
  }

  // Marks an individual notification as read.
  static bool markAsRead(String id) {
    final index = _notifications.indexWhere(
      (notification) => notification.id == id,
    );

    if (index == -1) {
      return false;
    }

    _notifications[index] = _notifications[index].copyWith(
      isRead: true,
    );

    return true;
  }

  // Marks all notifications as read.
  static void markAllAsRead() {
    for (int i = 0; i < _notifications.length; i++) {
      _notifications[i] = _notifications[i].copyWith(
        isRead: true,
      );
    }
  }
}
