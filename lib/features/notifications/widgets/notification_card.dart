
import 'package:material_ui/material_ui.dart';

import '../models/notification_model.dart';

class NotificationCard extends StatelessWidget {
  final EmployeeNotificationModel notification;
  final VoidCallback onTap;

  const NotificationCard({
    super.key,
    required this.notification,
    required this.onTap,
  });

  IconData get _notificationIcon {
    switch (notification.type) {
      case EmployeeNotificationType.leadAssigned:
        return Icons.person_add_alt_1_outlined;

      case EmployeeNotificationType.incomingCall:
        return Icons.call_received;

      case EmployeeNotificationType.followUpReminder:
        return Icons.calendar_month_outlined;

      case EmployeeNotificationType.callCompleted:
        return Icons.call_outlined;

      case EmployeeNotificationType.followUpCompleted:
        return Icons.task_alt;
    }
  }

  Color get _notificationColor {
    switch (notification.type) {
      case EmployeeNotificationType.leadAssigned:
        return const Color(0xFF2457C5);

      case EmployeeNotificationType.incomingCall:
        return const Color(0xFF16A36A);

      case EmployeeNotificationType.followUpReminder:
        return const Color(0xFFD97706);

      case EmployeeNotificationType.callCompleted:
        return const Color(0xFF9333EA);

      case EmployeeNotificationType.followUpCompleted:
        return const Color(0xFF16A36A);
    }
  }

  String _getTimeText(BuildContext context) {
    final now = DateTime.now();

    final difference = now.difference(notification.createdAt);

    if (difference.inMinutes < 1) {
      return 'Just now';
    }

    if (difference.inMinutes < 60) {
      return '${difference.inMinutes} min ago';
    }

    if (difference.inHours < 24 &&
        notification.createdAt.day == now.day) {
      return '${difference.inHours} hr ago';
    }

    final date = MaterialLocalizations.of(context)
        .formatMediumDate(notification.createdAt);

    final time = TimeOfDay.fromDateTime(
      notification.createdAt,
    ).format(context);

    return '$date · $time';
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: notification.isRead
            ? Colors.white
            : const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: const Color(0xFFE4E7EC),
        ),
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CircleAvatar(
                  radius: 23,
                  backgroundColor: _notificationColor.withAlpha(25),
                  child: Icon(
                    _notificationIcon,
                    color: _notificationColor,
                    size: 22,
                  ),
                ),

                const SizedBox(width: 12),

                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        notification.title,
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: notification.isRead
                              ? FontWeight.w600
                              : FontWeight.bold,
                          color: const Color(0xFF101828),
                        ),
                      ),

                      const SizedBox(height: 5),

                      Text(
                        notification.message,
                        style: const TextStyle(
                          fontSize: 12,
                          color: Color(0xFF667085),
                          height: 1.4,
                        ),
                      ),

                      const SizedBox(height: 8),

                      Text(
                        _getTimeText(context),
                        style: const TextStyle(
                          fontSize: 11,
                          color: Color(0xFF98A2B3),
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(width: 8),

                if (!notification.isRead)
                  Container(
                    width: 9,
                    height: 9,
                    margin: const EdgeInsets.only(top: 5),
                    decoration: const BoxDecoration(
                      color: Color(0xFF2457C5),
                      shape: BoxShape.circle,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
