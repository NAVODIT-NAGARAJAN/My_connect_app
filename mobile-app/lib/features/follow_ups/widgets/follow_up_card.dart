
import 'package:material_ui/material_ui.dart';

import '../models/follow_up_model.dart';

class FollowUpCard extends StatelessWidget {
  final FollowUpModel followUp;
  final VoidCallback? onMarkCompleted;

  const FollowUpCard({
    super.key,
    required this.followUp,
    this.onMarkCompleted,
  });

  // Format scheduled date.
  String _formatDate(BuildContext context) {
    return MaterialLocalizations.of(context)
        .formatMediumDate(followUp.scheduledAt);
  }

  // Format scheduled time.
  String _formatTime(BuildContext context) {
    return TimeOfDay.fromDateTime(
      followUp.scheduledAt,
    ).format(context);
  }

  // Get status color.
  Color _getStatusColor() {
    if (followUp.status == FollowUpStatus.completed) {
      return const Color(0xFF16A36A);
    }

    if (followUp.isOverdue) {
      return const Color(0xFFDC2626);
    }

    if (followUp.isToday) {
      return const Color(0xFFD97706);
    }

    return const Color(0xFF2457C5);
  }

  // Get status background color.
  Color _getStatusBackgroundColor() {
    if (followUp.status == FollowUpStatus.completed) {
      return const Color(0xFFECFDF3);
    }

    if (followUp.isOverdue) {
      return const Color(0xFFFEF2F2);
    }

    if (followUp.isToday) {
      return const Color(0xFFFFF7E6);
    }

    return const Color(0xFFEFF6FF);
  }

  @override
  Widget build(BuildContext context) {
    final isCompleted =
        followUp.status == FollowUpStatus.completed;

    final statusColor = _getStatusColor();

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFE4E7EC),
        ),
      ),

      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Customer information and status.
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CircleAvatar(
                radius: 23,
                backgroundColor:
                    const Color(0xFFEFF6FF),
                child: const Icon(
                  Icons.person_outline,
                  color: Color(0xFF2457C5),
                  size: 25,
                ),
              ),

              const SizedBox(width: 12),

              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      followUp.customerName,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF101828),
                      ),
                    ),

                    const SizedBox(height: 5),

                    Text(
                      followUp.phoneNumber,
                      style: const TextStyle(
                        fontSize: 12,
                        color: Color(0xFF667085),
                      ),
                    ),
                  ],
                ),
              ),

              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 9,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: _getStatusBackgroundColor(),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  followUp.displayStatus,
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                    color: statusColor,
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Scheduled date.
          Row(
            children: [
              const Icon(
                Icons.calendar_month_outlined,
                size: 17,
                color: Color(0xFF667085),
              ),

              const SizedBox(width: 8),

              Text(
                _formatDate(context),
                style: const TextStyle(
                  fontSize: 12,
                  color: Color(0xFF344054),
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),

          const SizedBox(height: 10),

          // Scheduled time.
          Row(
            children: [
              const Icon(
                Icons.access_time,
                size: 17,
                color: Color(0xFF667085),
              ),

              const SizedBox(width: 8),

              Text(
                _formatTime(context),
                style: const TextStyle(
                  fontSize: 12,
                  color: Color(0xFF344054),
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),

          // Follow-up notes.
          if (followUp.notes?.isNotEmpty == true) ...[
            const SizedBox(height: 12),

            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                followUp.notes!,
                style: const TextStyle(
                  fontSize: 12,
                  color: Color(0xFF475467),
                  height: 1.4,
                ),
              ),
            ),
          ],

          // Mark completed action.
          if (!isCompleted && onMarkCompleted != null) ...[
            const SizedBox(height: 16),

            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: onMarkCompleted,
                icon: const Icon(
                  Icons.check_circle_outline,
                  size: 18,
                ),
                label: const Text('Mark as Completed'),
                style: OutlinedButton.styleFrom(
                  foregroundColor:
                      const Color(0xFF16A36A),
                  side: const BorderSide(
                    color: Color(0xFF16A36A),
                  ),
                  padding: const EdgeInsets.symmetric(
                    vertical: 12,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
