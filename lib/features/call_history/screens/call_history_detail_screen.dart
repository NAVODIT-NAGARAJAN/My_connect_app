
import 'package:material_ui/material_ui.dart';

import '../../calling/models/call_session_model.dart';
import '../../calling/data/call_disposition_demo_data.dart';
import '../../follow_ups/data/follow_up_demo_data.dart';
import '../widgets/call_status_badge.dart';
import '../../calling/models/call_disposition_model.dart';

class CallHistoryDetailScreen extends StatelessWidget {
  final CallSessionModel call;

  const CallHistoryDetailScreen({
    super.key,
    required this.call,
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

  String _getDirection() {
    switch (call.direction) {
      case CallDirection.incoming:
        return 'Incoming Call';

      case CallDirection.outgoing:
        return 'Outgoing Call';
    }
  }

  Widget _buildInfoRow({
    required String label,
    required String value,
    IconData? icon,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        children: [
          if (icon != null) ...[
            Icon(
              icon,
              size: 19,
              color: const Color(0xFF667085),
            ),
            const SizedBox(width: 12),
          ],

          Expanded(
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 13,
                color: Color(0xFF667085),
              ),
            ),
          ),

          const SizedBox(width: 12),

          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: Color(0xFF101828),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionCard({
    required String title,
    required IconData icon,
    required List<Widget> children,
  }) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 18),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: const Color(0xFFE4E7EC),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                icon,
                size: 21,
                color: const Color(0xFF2457C5),
              ),

              const SizedBox(width: 9),

              Text(
                title,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),
            ],
          ),

          const SizedBox(height: 12),

          const Divider(
            color: Color(0xFFE4E7EC),
            height: 1,
          ),

          const SizedBox(height: 6),

          ...children,
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Retrieve the disposition associated with this call.
    final disposition =
        CallDispositionDemoData.getDispositionByCallId(
      call.id,
    );

    // Retrieve the follow-up associated with this call.
    final followUp =
        FollowUpDemoData.getFollowUpByCallId(
      call.id,
    );

    final customerName =
        call.customerName ?? 'Unknown caller';

    final date = MaterialLocalizations.of(context)
        .formatMediumDate(call.createdAt);

    final time = TimeOfDay.fromDateTime(
      call.createdAt,
    ).format(context);

    final durationText = call.connectedAt == null
        ? 'Not connected'
        : _formatDuration(call.duration);

    final directionIcon =
        call.direction == CallDirection.incoming
            ? Icons.call_received
            : Icons.call_made;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Call Details',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: Color(0xFF2457C5),
          ),
        ),
      ),

      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Customer profile.
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: const Color(0xFFE4E7EC),
                  ),
                ),
                child: Column(
                  children: [
                    CircleAvatar(
                      radius: 36,
                      backgroundColor:
                          const Color(0xFFEFF6FF),
                      child: const Icon(
                        Icons.person_outline,
                        size: 40,
                        color: Color(0xFF2457C5),
                      ),
                    ),

                    const SizedBox(height: 14),

                    Text(
                      customerName,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF101828),
                      ),
                    ),

                    const SizedBox(height: 6),

                    Text(
                      call.phoneNumber,
                      style: const TextStyle(
                        fontSize: 14,
                        color: Color(0xFF667085),
                      ),
                    ),

                    const SizedBox(height: 14),

                    CallStatusBadge(call: call),

                    const SizedBox(height: 12),

                    Text(
                      _getDirection(),
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF2457C5),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 20),

              // Call information.
              _buildSectionCard(
                title: 'Call Information',
                icon: Icons.phone_outlined,
                children: [
                  _buildInfoRow(
                    label: 'Call ID',
                    value: call.id,
                    icon: Icons.tag,
                  ),

                  _buildInfoRow(
                    label: 'Phone Number',
                    value: call.phoneNumber,
                    icon: Icons.phone,
                  ),

                  _buildInfoRow(
                    label: 'Call Direction',
                    value: _getDirection(),
                    icon: directionIcon,
                  ),

                  _buildInfoRow(
                    label: 'Call Duration',
                    value: durationText,
                    icon: Icons.access_time,
                  ),

                  _buildInfoRow(
                    label: 'Call Date',
                    value: date,
                    icon: Icons.calendar_today_outlined,
                  ),

                  _buildInfoRow(
                    label: 'Call Time',
                    value: time,
                    icon: Icons.schedule,
                  ),

                  _buildInfoRow(
                    label: 'Employee Extension',
                    value: call.employeeExtension,
                    icon: Icons.dialpad_outlined,
                  ),

                  if (call.leadId != null)
                    _buildInfoRow(
                      label: 'Lead ID',
                      value: call.leadId!,
                      icon: Icons.person_search_outlined,
                    ),
                ],
              ),

              // Call disposition information.
              _buildSectionCard(
                title: 'Call Disposition',
                icon: Icons.assignment_outlined,
                children: [
                  if (disposition == null)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Text(
                        'No disposition was saved for this call.',
                        style: TextStyle(
                          fontSize: 13,
                          color: Color(0xFF667085),
                        ),
                      ),
                    )
                  else ...[
                    _buildInfoRow(
                      label: 'Call Outcome',
                      value: disposition.outcome.displayName,
                    ),

                    _buildInfoRow(
                      label: 'Disposition Date',
                      value: MaterialLocalizations.of(context)
                          .formatMediumDate(
                        disposition.createdAt,
                      ),
                    ),

                    if (disposition.notes != null)
                      _buildInfoRow(
                        label: 'Call Notes',
                        value: disposition.notes!,
                      ),

                    if (disposition.nextFollowUpAt != null)
                      _buildInfoRow(
                        label: 'Next Follow-up',
                        value: MaterialLocalizations.of(context)
                            .formatMediumDate(
                          disposition.nextFollowUpAt!,
                        ),
                      ),
                  ],
                ],
              ),

              // Follow-up information.
              _buildSectionCard(
                title: 'Follow-up Information',
                icon: Icons.calendar_month_outlined,
                children: [
                  if (followUp == null)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Text(
                        'No follow-up is scheduled for this call.',
                        style: TextStyle(
                          fontSize: 13,
                          color: Color(0xFF667085),
                        ),
                      ),
                    )
                  else ...[
                    _buildInfoRow(
                      label: 'Follow-up ID',
                      value: followUp.id,
                    ),

                    _buildInfoRow(
                      label: 'Scheduled Date',
                      value: MaterialLocalizations.of(context)
                          .formatMediumDate(
                        followUp.scheduledAt,
                      ),
                    ),

                    _buildInfoRow(
                      label: 'Scheduled Time',
                      value: TimeOfDay.fromDateTime(
                        followUp.scheduledAt,
                      ).format(context),
                    ),

                    _buildInfoRow(
                      label: 'Follow-up Status',
                      value: followUp.displayStatus,
                    ),

                    if (followUp.notes != null)
                      _buildInfoRow(
                        label: 'Notes',
                        value: followUp.notes!,
                      ),
                  ],
                ],
              ),

              const SizedBox(height: 10),
            ],
          ),
        ),
      ),
    );
  }
}
