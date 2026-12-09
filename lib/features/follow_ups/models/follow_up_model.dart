
enum FollowUpStatus {
  pending,
  completed,
}

extension FollowUpStatusDetails on FollowUpStatus {
  String get displayName {
    switch (this) {
      case FollowUpStatus.pending:
        return 'Pending';

      case FollowUpStatus.completed:
        return 'Completed';
    }
  }
}

class FollowUpModel {
  final String id;
  final String callId;
  final String? leadId;

  final String customerName;
  final String phoneNumber;

  final DateTime scheduledAt;

  final String? notes;

  final DateTime createdAt;

  final FollowUpStatus status;

  const FollowUpModel({
    required this.id,
    required this.callId,
    this.leadId,
    required this.customerName,
    required this.phoneNumber,
    required this.scheduledAt,
    this.notes,
    required this.createdAt,
    this.status = FollowUpStatus.pending,
  });

  // Checks whether the follow-up date has passed.
  bool get isOverdue {
    return status == FollowUpStatus.pending &&
        scheduledAt.isBefore(DateTime.now());
  }

  // Provides the actual display status.
  String get displayStatus {
    if (status == FollowUpStatus.completed) {
      return 'Completed';
    }

    if (isOverdue) {
      return 'Overdue';
    }

    return 'Pending';
  }

  // Checks whether the follow-up is scheduled for today.
  bool get isToday {
    final now = DateTime.now();

    return scheduledAt.year == now.year &&
        scheduledAt.month == now.month &&
        scheduledAt.day == now.day;
  }

  // Checks whether the follow-up is scheduled for a future day.
  bool get isUpcoming {
    return status == FollowUpStatus.pending &&
        !isOverdue &&
        !isToday;
  }

  // Creates an updated copy of the follow-up.
  FollowUpModel copyWith({
    FollowUpStatus? status,
  }) {
    return FollowUpModel(
      id: id,
      callId: callId,
      leadId: leadId,
      customerName: customerName,
      phoneNumber: phoneNumber,
      scheduledAt: scheduledAt,
      notes: notes,
      createdAt: createdAt,
      status: status ?? this.status,
    );
  }
}
