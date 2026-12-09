
import '../models/call_session_model.dart';

class CallDemoData {
  const CallDemoData._();

  // Creates a simulated outgoing call.
  static CallSessionModel createOutgoingSession({
    required String phoneNumber,
    required String employeeExtension,
    String? leadId,
    String? customerName,
  }) {
    final now = DateTime.now();

    return CallSessionModel(
      id: 'CALL-${now.microsecondsSinceEpoch}',
      phoneNumber: phoneNumber,
      direction: CallDirection.outgoing,
      status: CallStatus.connecting,
      employeeExtension: employeeExtension,
      leadId: leadId,
      customerName: customerName,
      createdAt: now,
    );
  }

  // Creates a simulated incoming call.
  static CallSessionModel createIncomingSession({
    required String phoneNumber,
    required String employeeExtension,
  }) {
    final now = DateTime.now();

    return CallSessionModel(
      id: 'CALL-${now.microsecondsSinceEpoch}',
      phoneNumber: phoneNumber,
      direction: CallDirection.incoming,
      status: CallStatus.ringing,
      employeeExtension: employeeExtension,
      createdAt: now,
    );
  }
}
