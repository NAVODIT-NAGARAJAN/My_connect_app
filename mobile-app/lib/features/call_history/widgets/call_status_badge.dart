
import 'package:material_ui/material_ui.dart';

import '../../calling/models/call_session_model.dart';

class CallStatusBadge extends StatelessWidget {
  final CallSessionModel call;

  const CallStatusBadge({
    super.key,
    required this.call,
  });

  String get _statusText {
    switch (call.status) {
      case CallStatus.ended:
        return call.connectedAt == null
            ? 'Cancelled'
            : 'Answered';

      case CallStatus.missed:
        return 'Missed';

      case CallStatus.failed:
        return 'Failed';

      case CallStatus.ringing:
        return 'Ringing';

      case CallStatus.connecting:
        return 'Connecting';

      case CallStatus.active:
        return 'Active';
    }
  }

  Color get _statusColor {
    switch (call.status) {
      case CallStatus.ended:
        return call.connectedAt == null
            ? const Color(0xFF667085)
            : const Color(0xFF16A36A);

      case CallStatus.missed:
      case CallStatus.failed:
        return const Color(0xFFDC2626);

      case CallStatus.ringing:
      case CallStatus.connecting:
      case CallStatus.active:
        return const Color(0xFFD97706);
    }
  }

  Color get _backgroundColor {
    switch (call.status) {
      case CallStatus.ended:
        return call.connectedAt == null
            ? const Color(0xFFF2F4F7)
            : const Color(0xFFECFDF3);

      case CallStatus.missed:
      case CallStatus.failed:
        return const Color(0xFFFEF3F2);

      case CallStatus.ringing:
      case CallStatus.connecting:
      case CallStatus.active:
        return const Color(0xFFFFF7E6);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: 10,
        vertical: 5,
      ),
      decoration: BoxDecoration(
        color: _backgroundColor,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        _statusText,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: _statusColor,
        ),
      ),
    );
  }
}
