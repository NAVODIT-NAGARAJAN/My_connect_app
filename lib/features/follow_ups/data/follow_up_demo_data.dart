
import '../models/follow_up_model.dart';

class FollowUpDemoData {
  const FollowUpDemoData._();

  // Temporary storage for follow-up records.
  static final List<FollowUpModel> _followUps = [];

  // Returns all saved follow-ups.
  // Prevents other files from directly modifying the list.
  static List<FollowUpModel> get followUps {
    return List.unmodifiable(_followUps);
  }

  // Adds a new follow-up.
  static void addFollowUp(FollowUpModel followUp) {
    // Prevent duplicate follow-up IDs.
    final alreadyExists = _followUps.any(
      (item) => item.id == followUp.id,
    );

    if (alreadyExists) {
      throw StateError(
        'A follow-up with this ID already exists.',
      );
    }

    // Prevent creating multiple follow-ups for the same call.
    final callAlreadyExists = _followUps.any(
      (item) => item.callId == followUp.callId,
    );

    if (callAlreadyExists) {
      throw StateError(
        'A follow-up already exists for this call.',
      );
    }

    _followUps.add(followUp);
  }

  // Retrieves a follow-up using its ID.
  static FollowUpModel? getFollowUpById(String id) {
    for (final followUp in _followUps) {
      if (followUp.id == id) {
        return followUp;
      }
    }

    return null;
  }

  // Retrieves a follow-up associated with a call.
  static FollowUpModel? getFollowUpByCallId(String callId) {
    for (final followUp in _followUps) {
      if (followUp.callId == callId) {
        return followUp;
      }
    }

    return null;
  }

  // Marks a follow-up as completed.
  static bool markCompleted(String id) {
    final index = _followUps.indexWhere(
      (item) => item.id == id,
    );

    if (index == -1) {
      return false;
    }

    _followUps[index] = _followUps[index].copyWith(
      status: FollowUpStatus.completed,
    );

    return true;
  }
}
