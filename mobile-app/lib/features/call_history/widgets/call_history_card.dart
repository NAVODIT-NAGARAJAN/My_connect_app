
import 'package:material_ui/material_ui.dart';

import '../../calling/models/call_session_model.dart';
import 'call_status_badge.dart';

class CallHistoryCard extends StatelessWidget {
  final CallSessionModel call;
  final VoidCallback onTap;

  const CallHistoryCard({
    super.key,
    required this.call,
    required this.onTap,
  });

  String _formatDuration(Duration duration) {
    final hours = duration.inHours;
    final minutes = duration.inMinutes.remainder(60);
    final seconds = duration.inSeconds.remainder(60);

    if (hours > 0) {
      return '${hours.toString().padLeft(2, '0')}:'
          '${minutes.toString().padLeft(2, '0')}:'
          '${seconds.toString().padLeft(2, '0')}';
    }

    return '${duration.inMinutes.toString().padLeft(2, '0')}:'
        '${seconds.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final isIncoming =
        call.direction == CallDirection.incoming;

    final customerName =
        call.customerName ?? 'Unknown caller';

    final date = MaterialLocalizations.of(context)
        .formatMediumDate(call.createdAt);

    final time = TimeOfDay.fromDateTime(
      call.createdAt,
    ).format(context);

    final iconColor = isIncoming
        ? const Color(0xFF16A36A)
        : const Color(0xFF2457C5);

    final durationText = call.connectedAt == null
        ? 'No connected duration'
        : _formatDuration(call.duration);

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: Colors.white,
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
            child: Column(
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 23,
                      backgroundColor: const Color(0xFFF2F4F7),
                      child: Icon(
                        isIncoming
                            ? Icons.call_received
                            : Icons.call_made,
                        color: iconColor,
                        size: 23,
                      ),
                    ),

                    const SizedBox(width: 12),

                    Expanded(
                      child: Column(
                        crossAxisAlignment:
                            CrossAxisAlignment.start,
                        children: [
                          Text(
                            customerName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF101828),
                            ),
                          ),

                          const SizedBox(height: 4),

                          Text(
                            call.phoneNumber,
                            style: const TextStyle(
                              fontSize: 12,
                              color: Color(0xFF667085),
                            ),
                          ),

                          const SizedBox(height: 4),

                          Text(
                            isIncoming ? 'Incoming call' : 'Outgoing call',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w500,
                              color: iconColor,
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(width: 8),

                    CallStatusBadge(call: call),
                  ],
                ),

                const SizedBox(height: 14),

                const Divider(
                  height: 1,
                  color: Color(0xFFE4E7EC),
                ),

                const SizedBox(height: 12),

                Row(
                  children: [
                    const Icon(
                      Icons.calendar_today_outlined,
                      size: 14,
                      color: Color(0xFF667085),
                    ),

                    const SizedBox(width: 5),

                    Expanded(
                      child: Text(
                        '$date · $time',
                        style: const TextStyle(
                          fontSize: 11,
                          color: Color(0xFF667085),
                        ),
                      ),
                    ),

                    const Icon(
                      Icons.access_time,
                      size: 14,
                      color: Color(0xFF667085),
                    ),

                    const SizedBox(width: 5),

                    Text(
                      durationText,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF344054),
                      ),
                    ),

                    const SizedBox(width: 8),

                    const Icon(
                      Icons.arrow_forward_ios,
                      size: 13,
                      color: Color(0xFF98A2B3),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
