
import 'package:material_ui/material_ui.dart';

import '../models/notification_model.dart';
import '../data/notification_demo_data.dart';
import '../widgets/notification_card.dart';
import '../widgets/notification_filter.dart';

import '../../leads/screens/lead_list_screen.dart';
import '../../calling/screens/calling_screen.dart';
import '../../follow_ups/screens/follow_ups_screen.dart';
import '../../call_history/screens/call_history_screen.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() =>
      _NotificationsScreenState();
}

class _NotificationsScreenState
    extends State<NotificationsScreen> {
  NotificationFilterType _selectedFilter =
      NotificationFilterType.all;

  // Returns notifications based on the selected filter.
  List<EmployeeNotificationModel> get _filteredNotifications {
    final notifications = NotificationDemoData.notifications;

    switch (_selectedFilter) {
      case NotificationFilterType.all:
        return notifications;

      case NotificationFilterType.unread:
        return notifications
            .where((notification) => !notification.isRead)
            .toList();

      case NotificationFilterType.read:
        return notifications
            .where((notification) => notification.isRead)
            .toList();
    }
  }

  // Mark all notifications as read.
  void _markAllAsRead() {
    setState(() {
      NotificationDemoData.markAllAsRead();
    });

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('All notifications marked as read.'),
      ),
    );
  }

  // Handle notification selection.
  void _openNotification(
    EmployeeNotificationModel notification,
  ) {
    // Mark the notification as read.
    setState(() {
      NotificationDemoData.markAsRead(notification.id);
    });

    // Navigate to the related module.
    switch (notification.type) {
      case EmployeeNotificationType.leadAssigned:
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (context) => const LeadListScreen(),
          ),
        );
        break;

      case EmployeeNotificationType.incomingCall:
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (context) => const CallingScreen(),
          ),
        );
        break;

      case EmployeeNotificationType.followUpReminder:
      case EmployeeNotificationType.followUpCompleted:
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (context) => const FollowUpsScreen(),
          ),
        );
        break;

      case EmployeeNotificationType.callCompleted:
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (context) => const CallHistoryScreen(),
          ),
        );
        break;
    }
  }

  // Empty state.
  Widget _buildEmptyState() {
    String message;

    switch (_selectedFilter) {
      case NotificationFilterType.all:
        message = 'You have no notifications yet.';

      case NotificationFilterType.unread:
        message = 'You have no unread notifications.';

      case NotificationFilterType.read:
        message = 'You have no read notifications.';
    }

    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: 24,
          vertical: 65,
        ),
        child: Column(
          children: [
            const Icon(
              Icons.notifications_none_outlined,
              size: 58,
              color: Color(0xFF98A2B3),
            ),

            const SizedBox(height: 16),

            const Text(
              'No Notifications',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: Color(0xFF344054),
              ),
            ),

            const SizedBox(height: 8),

            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 13,
                color: Color(0xFF667085),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final notifications = _filteredNotifications;

    final unreadCount = NotificationDemoData.unreadCount;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Notifications',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: Color(0xFF2457C5),
          ),
        ),

        actions: [
          if (unreadCount > 0)
            TextButton(
              onPressed: _markAllAsRead,
              child: const Text(
                'Mark all read',
                style: TextStyle(
                  color: Color(0xFF2457C5),
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
        ],
      ),

      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Notification summary.
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: const Color(0xFFEFF6FF),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.notifications_active_outlined,
                      size: 27,
                      color: Color(0xFF2457C5),
                    ),

                    const SizedBox(width: 12),

                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Your Notifications',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF101828),
                            ),
                          ),

                          const SizedBox(height: 4),

                          Text(
                            unreadCount == 0
                                ? 'You are all caught up.'
                                : 'You have $unreadCount unread notifications.',
                            style: const TextStyle(
                              fontSize: 12,
                              color: Color(0xFF667085),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 25),

              const Text(
                'Recent Notifications',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),

              const SizedBox(height: 14),

              // Notification filters.
              NotificationFilter(
                selectedFilter: _selectedFilter,
                onFilterChanged: (filter) {
                  setState(() {
                    _selectedFilter = filter;
                  });
                },
              ),

              const SizedBox(height: 20),

              // Notification records.
              if (notifications.isEmpty)
                _buildEmptyState()
              else
                ...notifications.map(
                  (notification) => NotificationCard(
                    notification: notification,
                    onTap: () {
                      _openNotification(notification);
                    },
                  ),
                ),

              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }
}
