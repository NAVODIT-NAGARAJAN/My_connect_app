
enum CallDisposition {
  interested,
  notInterested,
  callBackLater,
  noAnswer,
  busy,
  converted,
  wrongNumber,
}

/// Provides display information and follow-up rules
/// for each call disposition.
extension CallDispositionDetails on CallDisposition {
  String get displayName {
    switch (this) {
      case CallDisposition.interested:
        return 'Interested';

      case CallDisposition.notInterested:
        return 'Not Interested';

      case CallDisposition.callBackLater:
        return 'Call Back Later';

      case CallDisposition.noAnswer:
        return 'No Answer';

      case CallDisposition.busy:
        return 'Busy';

      case CallDisposition.converted:
        return 'Converted';

      case CallDisposition.wrongNumber:
        return 'Wrong Number';
    }
  }

  /// Whether this outcome requires a scheduled follow-up.
  bool get requiresFollowUp {
    return this == CallDisposition.callBackLater;
  }

  /// Whether this outcome allows follow-up scheduling.
  bool get allowsFollowUp {
    return this == CallDisposition.interested ||
        this == CallDisposition.callBackLater ||
        this == CallDisposition.noAnswer ||
        this == CallDisposition.busy;
  }
}

class CallDispositionModel {
  final String id;
  final String callId;
  final String? leadId;
  final CallDisposition outcome;
  final String? notes;
  final DateTime? nextFollowUpAt;
  final DateTime createdAt;

  const CallDispositionModel({
    required this.id,
    required this.callId,
    this.leadId,
    required this.outcome,
    this.notes,
    this.nextFollowUpAt,
    required this.createdAt,
  });
}
