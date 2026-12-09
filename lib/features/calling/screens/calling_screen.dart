
import 'package:material_ui/material_ui.dart';

import '../../../features/dashboard/data/dashboard_demo_data.dart';
import '../../leads/models/lead_model.dart';
import '../../call_history/data/call_history_demo_data.dart';
import '../../notifications/data/notification_demo_data.dart';
import '../../notifications/models/notification_model.dart';
import '../data/call_demo_data.dart';
import '../data/call_disposition_demo_data.dart';
import '../models/call_session_model.dart';
import '../models/call_disposition_model.dart';
import 'call_session_screen.dart';
import 'call_disposition_screen.dart';
import '../../follow_ups/data/follow_up_demo_data.dart';
import '../../follow_ups/models/follow_up_model.dart';

class CallingScreen extends StatefulWidget {
  final LeadModel? lead;

  const CallingScreen({
    super.key,
    this.lead,
  });

  @override
  State<CallingScreen> createState() => _CallingScreenState();
}

class _CallingScreenState extends State<CallingScreen> {
  late final TextEditingController _phoneController;

  final List<String> _dialPadKeys = const [
    '1', '2', '3',
    '4', '5', '6',
    '7', '8', '9',
    '*', '0', '#',
  ];

  @override
  void initState() {
    super.initState();

    _phoneController = TextEditingController(
      text: widget.lead?.phoneNumber ?? '',
    );
  }

  @override
  void dispose() {
    _phoneController.dispose();
    super.dispose();
  }

  // Add a digit to the phone number.
  void _addDigit(String digit) {
    final currentText = _phoneController.text;
    final updatedText = '$currentText$digit';

    _phoneController.value = TextEditingValue(
      text: updatedText,
      selection: TextSelection.collapsed(
        offset: updatedText.length,
      ),
    );
  }

  // Remove the last digit.
  void _removeLastDigit() {
    final currentText = _phoneController.text;

    if (currentText.isEmpty) {
      return;
    }

    final updatedText =
        currentText.substring(0, currentText.length - 1);

    _phoneController.value = TextEditingValue(
      text: updatedText,
      selection: TextSelection.collapsed(
        offset: updatedText.length,
      ),
    );
  }

  // Start an outgoing simulated call.
  Future<void> _startCall() async {
    final phoneNumber = _phoneController.text.trim();

    if (phoneNumber.isEmpty) {
      _showMessage('Please enter a phone number.');
      return;
    }

    final employeeExtension =
        DashboardDemoData.summary.extension;

    final session = CallDemoData.createOutgoingSession(
      phoneNumber: phoneNumber,
      employeeExtension: employeeExtension,
      leadId: widget.lead?.id,
      customerName: widget.lead?.customerName,
    );

    await _openCallSession(session);
  }

  // Simulate an incoming call.
  Future<void> _simulateIncomingCall() async {
    final phoneNumber = _phoneController.text.trim();

    if (phoneNumber.isEmpty) {
      _showMessage(
        'Enter a caller phone number to simulate an incoming call.',
      );
      return;
    }

    final employeeExtension =
        DashboardDemoData.summary.extension;

    final session = CallDemoData.createIncomingSession(
      phoneNumber: phoneNumber,
      employeeExtension: employeeExtension,
    );

    // Generate an incoming-call notification.
    NotificationDemoData.addNotification(
      title: 'Incoming Call',
      message:
          'An incoming call from $phoneNumber was received on '
          'your extension $employeeExtension.',
      type: EmployeeNotificationType.incomingCall,
      relatedId: session.id,
    );

    await _openCallSession(session);
  }

  // Open the common call session screen.
  Future<void> _openCallSession(
    CallSessionModel session,
  ) async {
    final completedSession =
        await Navigator.of(context).push<CallSessionModel>(
      MaterialPageRoute(
        builder: (context) {
          return CallSessionScreen(
            session: session,
          );
        },
      ),
    );

    if (!mounted || completedSession == null) {
      return;
    }

    await _handleCompletedCall(completedSession);
  }

  // Generate a notification after a call finishes.
  void _createCallNotification(
    CallSessionModel call,
  ) {
    final contactName =
        call.customerName ?? call.phoneNumber;

    final direction = call.direction == CallDirection.incoming
        ? 'Incoming'
        : 'Outgoing';

    String title;
    String message;

    if (call.status == CallStatus.missed) {
      title = 'Missed Call';
      message =
          '$direction call from $contactName was marked as missed.';
    } else if (call.status == CallStatus.failed) {
      title = 'Call Failed';
      message =
          '$direction call with $contactName could not be completed.';
    } else if (call.connectedAt == null) {
      title = 'Call Cancelled';
      message =
          '$direction call with $contactName was cancelled.';
    } else {
      title = 'Call Completed';
      message =
          '$direction call with $contactName has been completed.';
    }

    NotificationDemoData.addNotification(
      title: title,
      message: message,
      type: EmployeeNotificationType.callCompleted,
      relatedId: call.id,
    );
  }

  // Handle completed incoming and outgoing calls.
  Future<void> _handleCompletedCall(
    CallSessionModel completedSession,
  ) async {
    // Step 1: Save the completed call in Call History.
    CallHistoryDemoData.addCall(
      completedSession,
    );

    // Step 2: Generate a call activity notification.
    _createCallNotification(completedSession);

    String message;

    if (completedSession.status == CallStatus.missed) {
      message = completedSession.direction == CallDirection.incoming
          ? 'Incoming call declined and saved to Call History.'
          : 'Call marked as missed.';
    } else if (completedSession.status == CallStatus.failed) {
      message = 'Call failed and saved to Call History.';
    } else if (completedSession.status == CallStatus.ended &&
        completedSession.connectedAt == null) {
      message = 'Call cancelled and saved to Call History.';
    } else if (completedSession.status == CallStatus.ended &&
        completedSession.connectedAt != null) {

      // Step 3: Open Call Disposition after a connected call ends.
      final disposition =
          await Navigator.of(context).push<CallDispositionModel>(
        MaterialPageRoute(
          builder: (context) {
            return CallDispositionScreen(
              session: completedSession,
            );
          },
        ),
      );

      if (!mounted) {
        return;
      }

      if (disposition == null) {
        message =
            'Call completed. Disposition was not saved.';
      } else {
        // Step 4: Save call disposition.
        CallDispositionDemoData.addDisposition(
          disposition,
        );

        // Step 5: Check whether a follow-up was scheduled.
        if (disposition.outcome.allowsFollowUp &&
            disposition.nextFollowUpAt != null) {

          final existingFollowUp =
              FollowUpDemoData.getFollowUpByCallId(
            completedSession.id,
          );

          if (existingFollowUp != null) {
            message =
                'Call disposition saved. Follow-up already exists.';
          } else {
            final now = DateTime.now();

            final followUp = FollowUpModel(
              id: 'FOLLOW-${disposition.id}',
              callId: completedSession.id,
              leadId: completedSession.leadId,
              customerName:
                  completedSession.customerName ?? 'Unknown caller',
              phoneNumber: completedSession.phoneNumber,
              scheduledAt: disposition.nextFollowUpAt!,
              notes: disposition.notes,
              createdAt: now,
            );

            // Step 6: Save follow-up.
            FollowUpDemoData.addFollowUp(
              followUp,
            );

            // Step 7: Generate follow-up reminder notification.
            final scheduledDate =
                MaterialLocalizations.of(context)
                    .formatMediumDate(followUp.scheduledAt);

            final scheduledTime =
                TimeOfDay.fromDateTime(
              followUp.scheduledAt,
            ).format(context);

            NotificationDemoData.addNotification(
              title: 'Follow-up Reminder',
              message:
                  'A follow-up with ${followUp.customerName} '
                  'has been scheduled for $scheduledDate at $scheduledTime.',
              type: EmployeeNotificationType.followUpReminder,
              relatedId: followUp.id,
            );

            message =
                'Call disposition and follow-up saved successfully.';
          }
        } else {
          message = 'Call disposition saved successfully.';
        }
      }
    } else {
      message = 'Call completed and saved to Call History.';
    }

    _showMessage(message);
  }

  // Display feedback message.
  void _showMessage(String message) {
    if (!mounted) return;

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
      ),
    );
  }

  // Build an individual dial-pad button.
  Widget _buildDialPadButton(String digit) {
    return OutlinedButton(
      onPressed: () => _addDigit(digit),
      style: OutlinedButton.styleFrom(
        foregroundColor: const Color(0xFF101828),
        side: const BorderSide(
          color: Color(0xFFE4E7EC),
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
        ),
      ),
      child: Text(
        digit,
        style: const TextStyle(
          fontSize: 22,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final employeeExtension =
        DashboardDemoData.summary.extension;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Calling',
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
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              // Simulation notice.
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFF7E6),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'SIMULATION MODE - Calls are not connected '
                  'to a real telephone network.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFFB45309),
                  ),
                ),
              ),

              const SizedBox(height: 24),

              // Selected lead information.
              if (widget.lead != null) ...[
                Text(
                  widget.lead!.customerName,
                  style: const TextStyle(
                    fontSize: 19,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF101828),
                  ),
                ),

                const SizedBox(height: 5),

                Text(
                  'Lead ID: ${widget.lead!.id}',
                  style: const TextStyle(
                    fontSize: 12,
                    color: Color(0xFF667085),
                  ),
                ),

                const SizedBox(height: 20),
              ],

              // Phone number input.
              TextField(
                controller: _phoneController,
                keyboardType: TextInputType.phone,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 1,
                ),
                decoration: InputDecoration(
                  hintText: 'Enter phone number',
                  prefixIcon: const Icon(
                    Icons.phone_outlined,
                  ),
                  suffixIcon: IconButton(
                    onPressed: _removeLastDigit,
                    icon: const Icon(
                      Icons.backspace_outlined,
                    ),
                  ),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
              ),

              const SizedBox(height: 20),

              // Dial pad.
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: _dialPadKeys.length,
                gridDelegate:
                    const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 3,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: 1.5,
                ),
                itemBuilder: (context, index) {
                  return _buildDialPadButton(
                    _dialPadKeys[index],
                  );
                },
              ),

              const SizedBox(height: 24),

              // Assigned employee extension.
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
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
                      'Your Assigned Extension',
                      style: TextStyle(
                        fontSize: 12,
                        color: Color(0xFF667085),
                      ),
                    ),

                    const SizedBox(height: 5),

                    Text(
                      employeeExtension,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF2457C5),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 24),

              // Outgoing call button.
              SizedBox(
                width: 75,
                height: 75,
                child: ElevatedButton(
                  onPressed: _startCall,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF16A36A),
                    foregroundColor: Colors.white,
                    shape: const CircleBorder(),
                    padding: EdgeInsets.zero,
                  ),
                  child: const Icon(
                    Icons.call,
                    size: 32,
                  ),
                ),
              ),

              const SizedBox(height: 10),

              const Text(
                'Start Outgoing Call',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF344054),
                ),
              ),

              const SizedBox(height: 24),

              // Incoming call simulation button.
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: _simulateIncomingCall,
                  icon: const Icon(
                    Icons.call_received,
                  ),
                  label: const Text(
                    'Simulate Incoming Call',
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: const Color(0xFF2457C5),
                    side: const BorderSide(
                      color: Color(0xFF2457C5),
                    ),
                    padding: const EdgeInsets.symmetric(
                      vertical: 15,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
