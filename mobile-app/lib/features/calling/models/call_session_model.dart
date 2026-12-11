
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
  final int? serverDurationSeconds;
  final bool recordingAvailable;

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
    this.serverDurationSeconds,
    this.recordingAvailable = false,
  });

  factory CallSessionModel.fromCallLogJson(Map<String, dynamic> json) {
    final id = json['id'];
    final directionValue = json['direction'];
    final statusValue = json['status'];
    if (id is! String || directionValue is! String || statusValue is! String) {
      throw const FormatException('The call-log response is missing required data.');
    }

    final direction = directionValue == 'incoming'
        ? CallDirection.incoming
        : CallDirection.outgoing;
    final connectedAt = _date(json['answeredAt']);
    final endedAt = _date(json['endedAt']);
    return CallSessionModel(
      id: id,
      phoneNumber: direction == CallDirection.incoming
          ? (json['fromNumber'] as String? ?? 'Unknown number')
          : (json['toNumber'] as String? ?? 'Unknown number'),
      direction: direction,
      status: _status(statusValue, endedAt != null),
      employeeExtension: 'Unavailable',
      leadId: json['leadId'] as String?,
      createdAt: _date(json['createdAt']) ?? DateTime.now(),
      connectedAt: connectedAt,
      endedAt: endedAt,
      serverDurationSeconds: (json['durationSeconds'] as num?)?.toInt(),
      recordingAvailable: json['recordingAvailable'] == true,
    );
  }

  static DateTime? _date(Object? value) {
    return value is String ? DateTime.tryParse(value) : null;
  }

  static CallStatus _status(String value, bool hasEnded) {
    switch (value) {
      case 'ringing':
      case 'initiated':
        return CallStatus.ringing;
      case 'answered':
        return hasEnded ? CallStatus.ended : CallStatus.active;
      case 'completed':
        return CallStatus.ended;
      case 'missed':
      case 'busy':
      case 'cancelled':
        return CallStatus.missed;
      case 'failed':
        return CallStatus.failed;
      default:
        return CallStatus.failed;
    }
  }

  Duration get duration {
    if (serverDurationSeconds != null) {
      return Duration(seconds: serverDurationSeconds!);
    }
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
