
import 'package:material_ui/material_ui.dart';

import '../../../models/recent_activity.dart';

class RecentActivities extends StatelessWidget {
  final List<RecentActivity> activities;

  const RecentActivities({
    super.key,
    required this.activities,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Recent Activities',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: Color(0xFF101828),
          ),
        ),

        const SizedBox(height: 16),

        if (activities.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 20),
            child: Center(
              child: Text(
                'No recent activities found.',
                style: TextStyle(
                  color: Color(0xFF667085),
                ),
              ),
            ),
          )
        else
          ...activities.map(
            (activity) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _ActivityTile(activity: activity),
            ),
          ),
      ],
    );
  }
}

class _ActivityTile extends StatelessWidget {
  final RecentActivity activity;

  const _ActivityTile({
    required this.activity,
  });

  IconData get activityIcon {
    switch (activity.activityType) {
      case RecentActivityType.incomingCall:
        return Icons.phone_in_talk_outlined;

      case RecentActivityType.outgoingCall:
        return Icons.phone_callback_outlined;

      case RecentActivityType.followUp:
        return Icons.calendar_month_outlined;
    }
  }

  Color get activityColor {
    switch (activity.activityType) {
      case RecentActivityType.incomingCall:
        return const Color(0xFF2457C5);

      case RecentActivityType.outgoingCall:
        return const Color(0xFF16A36A);

      case RecentActivityType.followUp:
        return const Color(0xFFD97706);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),

      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: const Color(0xFFE4E7EC),
        ),
      ),

      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: activityColor.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              activityIcon,
              color: activityColor,
              size: 21,
            ),
          ),

          const SizedBox(width: 12),

          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  activity.customerName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF101828),
                  ),
                ),

                const SizedBox(height: 5),

                Text(
                  '${activity.activityType.name} - ${activity.details}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11,
                    color: Color(0xFF667085),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(width: 8),

          Text(
            activity.timeLabel,
            style: const TextStyle(
              fontSize: 10,
              color: Color(0xFF667085),
            ),
          ),
        ],
      ),
    );
  }
}
