
import '../../calling/models/call_session_model.dart';

class CallHistoryDemoData {
  const CallHistoryDemoData._();

  // Temporary storage for completed call records.
  static final List<CallSessionModel> _calls = [];

  // Returns all calls, newest first.
  static List<CallSessionModel> get calls {
    final sortedCalls = [..._calls]
      ..sort(
        (a, b) => b.createdAt.compareTo(a.createdAt),
      );

    return List.unmodifiable(sortedCalls);
  }

  // Saves a completed call.
  static void addCall(CallSessionModel call) {
    if (!call.isFinished) {
      throw ArgumentError(
        'Only completed calls can be added to Call History.',
      );
    }

    // Prevent duplicate call records.
    final alreadyExists = _calls.any(
      (item) => item.id == call.id,
    );

    if (alreadyExists) {
      throw StateError(
        'This call already exists in Call History.',
      );
    }

    _calls.add(call);
  }

  // Returns calls belonging to a particular employee extension.
  static List<CallSessionModel> getCallsByExtension(
    String employeeExtension,
  ) {
    final employeeCalls = _calls
        .where(
          (call) =>
              call.employeeExtension == employeeExtension,
        )
        .toList()
      ..sort(
        (a, b) => b.createdAt.compareTo(a.createdAt),
      );

    return List.unmodifiable(employeeCalls);
  }

  // Finds a call using its unique ID.
  static CallSessionModel? getCallById(String callId) {
    for (final call in _calls) {
      if (call.id == callId) {
        return call;
      }
    }

    return null;
  }
}
