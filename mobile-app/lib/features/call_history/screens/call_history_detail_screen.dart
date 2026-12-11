
import 'package:material_ui/material_ui.dart';

import '../../calling/models/call_session_model.dart';
import '../widgets/call_status_badge.dart';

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
    final customerName = call.customerName ?? 'Unknown caller';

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

                  if (call.employeeExtension != 'Unavailable')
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

              _buildSectionCard(
                title: 'Call Disposition',
                icon: Icons.assignment_outlined,
                children: [
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      'Disposition data is not available because the backend does not currently expose a disposition resource.',
                      style: TextStyle(fontSize: 13, color: Color(0xFF667085)),
                    ),
                  ),
                ],
              ),

              _buildSectionCard(
                title: 'Follow-up Information',
                icon: Icons.calendar_month_outlined,
                children: [
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      'Follow-up association is not included in the call-log response.',
                      style: TextStyle(fontSize: 13, color: Color(0xFF667085)),
                    ),
                  ),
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
