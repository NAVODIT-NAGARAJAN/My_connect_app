
import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../models/call_session_model.dart';

class CallSessionScreen extends StatefulWidget {
  final CallSessionModel session;

  const CallSessionScreen({
    super.key,
    required this.session,
  });

  @override
  State<CallSessionScreen> createState() =>
      _CallSessionScreenState();
}

class _CallSessionScreenState
    extends State<CallSessionScreen> {
  late CallStatus _status;

  DateTime? _connectedAt;

  Duration _duration = Duration.zero;

  Timer? _timer;

  @override
  void initState() {
    super.initState();

    _status = widget.session.status;
    _connectedAt = widget.session.connectedAt;

    if (_status == CallStatus.active) {
      _startTimer();
    }
  }

  void _simulateAnswer() {
    if (_status != CallStatus.connecting &&
        _status != CallStatus.ringing) {
      return;
    }

    setState(() {
      _status = CallStatus.active;
      _connectedAt = DateTime.now();
    });

    _startTimer();
  }

  void _startTimer() {
    _timer?.cancel();

    final startTime = _connectedAt;

    if (startTime == null) {
      return;
    }

    _timer = Timer.periodic(
      const Duration(seconds: 1),
      (timer) {
        if (!mounted) {
          timer.cancel();
          return;
        }

        setState(() {
          _duration = DateTime.now().difference(startTime);
        });
      },
    );
  }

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

  String _getStatusText() {
    switch (_status) {
      case CallStatus.ringing:
        return 'Incoming call';

      case CallStatus.connecting:
        return 'Connecting...';

      case CallStatus.active:
        return 'Call connected (simulation)';

      case CallStatus.ended:
        return 'Call ended';

      case CallStatus.missed:
        return 'Missed call';

      case CallStatus.failed:
        return 'Call failed';
    }
  }

  void _finishCall({
    CallStatus finalStatus = CallStatus.ended,
  }) {
    _timer?.cancel();

    final completedSession = CallSessionModel(
      id: widget.session.id,
      phoneNumber: widget.session.phoneNumber,
      direction: widget.session.direction,
      status: finalStatus,
      employeeExtension: widget.session.employeeExtension,
      leadId: widget.session.leadId,
      customerName: widget.session.customerName,
      createdAt: widget.session.createdAt,
      connectedAt: _connectedAt,
      endedAt: DateTime.now(),
    );

    Navigator.of(context).pop(completedSession);
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    

    final customerName =
        widget.session.customerName ?? 'Unknown caller';

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Call Session',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: Color(0xFF2457C5),
          ),
        ),
      ),

      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),

          child: Column(
            children: [
              // Simulation notice
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFF7E6),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'SIMULATED CALL - No real telephone '
                  'connection is being made.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: Color(0xFFB45309),
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),

              const SizedBox(height: 40),

              // Customer profile
              CircleAvatar(
                radius: 48,
                backgroundColor: const Color(0xFFEFF6FF),
                child: const Icon(
                  Icons.person_outline,
                  size: 52,
                  color: Color(0xFF2457C5),
                ),
              ),

              const SizedBox(height: 20),

              Text(
                customerName,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 23,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),

              const SizedBox(height: 8),

              Text(
                widget.session.phoneNumber,
                style: const TextStyle(
                  fontSize: 15,
                  color: Color(0xFF667085),
                ),
              ),

              const SizedBox(height: 24),

              // Call status
              Text(
                _getStatusText(),
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF2457C5),
                ),
              ),

              const SizedBox(height: 12),

              // Call duration
              if (_status == CallStatus.active)
                Text(
                  _formatDuration(_duration),
                  style: const TextStyle(
                    fontSize: 30,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF101828),
                  ),
                ),

              const SizedBox(height: 24),

              // Assigned employee extension
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFFE4E7EC),
                  ),
                ),
                child: Column(
                  children: [
                    const Text(
                      'Employee Extension',
                      style: TextStyle(
                        fontSize: 12,
                        color: Color(0xFF667085),
                      ),
                    ),

                    const SizedBox(height: 6),

                    Text(
                      widget.session.employeeExtension,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF344054),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 40),

              // Call controls
              if (_status == CallStatus.connecting) ...[
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: _simulateAnswer,
                    icon: const Icon(Icons.call),
                    label: const Text('Simulate Answer'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF16A36A),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(
                        vertical: 15,
                      ),
                    ),
                  ),
                ),

                const SizedBox(height: 12),

                _buildEndButton('Cancel Call'),
              ],

              if (_status == CallStatus.ringing) ...[
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: _simulateAnswer,
                        icon: const Icon(Icons.call),
                        label: const Text('Accept'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor:
                              const Color(0xFF16A36A),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(
                            vertical: 15,
                          ),
                        ),
                      ),
                    ),

                    const SizedBox(width: 12),

                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () {
                          _finishCall(
                            finalStatus: CallStatus.missed,
                          );
                        },
                        icon: const Icon(Icons.call_end),
                        label: const Text('Decline'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor:
                              const Color(0xFFDC2626),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(
                            vertical: 15,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],

              if (_status == CallStatus.active)
                _buildEndButton('End Call'),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildEndButton(String label) {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: () {
          _finishCall();
        },
        icon: const Icon(Icons.call_end),
        label: Text(label),
        style: ElevatedButton.styleFrom(
          backgroundColor: const Color(0xFFDC2626),
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(
            vertical: 15,
          ),
        ),
      ),
    );
  }
}
