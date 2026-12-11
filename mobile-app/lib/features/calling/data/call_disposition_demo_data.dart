
import '../models/call_disposition_model.dart';

class CallDispositionDemoData {
  const CallDispositionDemoData._();

  // Temporary storage for call disposition records.
  static final List<CallDispositionModel> _dispositions = [];

  // Returns all saved dispositions.
  // The original list cannot be modified by other files.
  static List<CallDispositionModel> get dispositions {
    return List.unmodifiable(_dispositions);
  }

  // Adds a new disposition.
  static void addDisposition(
    CallDispositionModel disposition,
  ) {
    // Each call should have only one disposition.
    final alreadyExists = _dispositions.any(
      (item) => item.callId == disposition.callId,
    );

    if (alreadyExists) {
      throw StateError(
        'A disposition already exists for this call.',
      );
    }

    _dispositions.add(disposition);
  }

  // Finds a disposition using its call ID.
  static CallDispositionModel? getDispositionByCallId(
    String callId,
  ) {
    for (final disposition in _dispositions) {
      if (disposition.callId == callId) {
        return disposition;
      }
    }

    return null;
  }
}
