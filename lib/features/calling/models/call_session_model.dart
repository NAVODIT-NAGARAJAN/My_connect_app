
enum CallDirection {
  incoming,
  outgoing,
}

enum CallStatus {
  ringing,
  connecting,
  active,
  ended,
  missed,
  failed,
}

class CallSessionModel {
  final String id;
  final String phoneNumber;
  final CallDirection direction;
  final CallStatus status;
  final String employeeExtension;
  final String? leadId;
  final String? customerName;
  final DateTime createdAt;
  final DateTime? connectedAt;
  final DateTime? endedAt;

  const CallSessionModel({
    required this.id,
    required this.phoneNumber,
    required this.direction,
    required this.status,
    required this.employeeExtension,
    this.leadId,
    this.customerName,
    required this.createdAt,
    this.connectedAt,
    this.endedAt,
  });

  Duration get duration {
    if (connectedAt == null) {
      return Duration.zero;
    }

    final endTime = endedAt ?? DateTime.now();

    if (endTime.isBefore(connectedAt!)) {
      return Duration.zero;
    }

    return endTime.difference(connectedAt!);
  }

  bool get isFinished {
    return status == CallStatus.ended ||
        status == CallStatus.missed ||
        status == CallStatus.failed;
  }
}
