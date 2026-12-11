enum FollowUpStatus {
  pending,
  scheduled,
  inProgress,
  completed,
  cancelled,
  missed,
}

extension FollowUpStatusDetails on FollowUpStatus {
  String get displayName {
    switch (this) {
      case FollowUpStatus.pending:
        return 'Pending';
      case FollowUpStatus.scheduled:
        return 'Scheduled';
      case FollowUpStatus.inProgress:
        return 'In progress';
      case FollowUpStatus.completed:
        return 'Completed';
      case FollowUpStatus.cancelled:
        return 'Cancelled';
      case FollowUpStatus.missed:
        return 'Missed';
    }
  }
}

class FollowUpModel {
  final String id;
  final String? callId;
  final String? leadId;
  final String? customerId;
  final String customerName;
  final String phoneNumber;
  final DateTime scheduledAt;
  final String channel;
  final String subject;
  final String? notes;
  final String? outcome;
  final DateTime createdAt;
  final FollowUpStatus status;

  const FollowUpModel({
    required this.id,
    this.callId,
    this.leadId,
    this.customerId,
    this.customerName = 'Customer unavailable',
    this.phoneNumber = 'Phone unavailable',
    required this.scheduledAt,
    this.channel = 'other',
    this.subject = 'Follow-up',
    this.notes,
    this.outcome,
    required this.createdAt,
    this.status = FollowUpStatus.pending,
  });

  factory FollowUpModel.fromJson(Map<String, dynamic> json) {
    return FollowUpModel(
      id: _requiredId(json),
      leadId: _optional(json['leadId']),
      customerId: _optional(json['customerId']),
      scheduledAt: _requiredDate(json['scheduledAt']),
      channel: _optional(json['channel']) ?? 'other',
      subject: _optional(json['subject']) ?? 'Follow-up',
      notes: _optional(json['notes']),
      outcome: _optional(json['outcome']),
      createdAt: _date(json['createdAt']) ?? DateTime.now(),
      status: _status(_optional(json['status'])),
    );
  }

  bool get isCompleted => status == FollowUpStatus.completed;

  bool get isOverdue {
    return !isCompleted &&
        status != FollowUpStatus.cancelled &&
        scheduledAt.isBefore(DateTime.now());
  }

  bool get isToday {
    final now = DateTime.now();
    return scheduledAt.year == now.year &&
        scheduledAt.month == now.month &&
        scheduledAt.day == now.day;
  }

  bool get isUpcoming => !isCompleted && !isOverdue && !isToday;

  String get displayStatus {
    if (isOverdue) return 'Overdue';
    return status.displayName;
  }

  FollowUpModel copyWith({FollowUpStatus? status, String? outcome}) {
    return FollowUpModel(
      id: id,
      callId: callId,
      leadId: leadId,
      customerId: customerId,
      customerName: customerName,
      phoneNumber: phoneNumber,
      scheduledAt: scheduledAt,
      channel: channel,
      subject: subject,
      notes: notes,
      outcome: outcome ?? this.outcome,
      createdAt: createdAt,
      status: status ?? this.status,
    );
  }

  static String _requiredId(Map<String, dynamic> json) {
    final value = json['id'] ?? json['_id'];
    if (value is! String || value.trim().isEmpty) {
      throw const FormatException('The follow-up response is missing required data.');
    }
    return value;
  }

  static DateTime _requiredDate(Object? value) {
    final parsed = _date(value);
    if (parsed == null) {
      throw const FormatException('The follow-up response contains an invalid date.');
    }
    return parsed;
  }

  static DateTime? _date(Object? value) {
    return value is String ? DateTime.tryParse(value) : null;
  }

  static String? _optional(Object? value) {
    return value is String && value.trim().isNotEmpty ? value : null;
  }

  static FollowUpStatus _status(String? value) {
    switch (value) {
      case 'scheduled':
        return FollowUpStatus.scheduled;
      case 'in_progress':
        return FollowUpStatus.inProgress;
      case 'completed':
        return FollowUpStatus.completed;
      case 'cancelled':
        return FollowUpStatus.cancelled;
      case 'missed':
        return FollowUpStatus.missed;
      default:
        return FollowUpStatus.pending;
    }
  }
}
