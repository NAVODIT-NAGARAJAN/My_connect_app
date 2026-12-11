import 'customer_model.dart';

class LeadModel {
  final String id;
  final String title;
  final String customerId;
  final String customerName;
  final String phoneNumber;
  final String? email;
  final String? companyName;
  final String status;
  final String priority;
  final String? source;
  final String? notes;
  final DateTime? expectedCloseDate;
  final DateTime? nextFollowUpAt;
  final CustomerModel? customer;

  const LeadModel({
    required this.id,
    this.title = '',
    this.customerId = '',
    this.customerName = 'Customer unavailable',
    this.phoneNumber = 'Phone unavailable',
    this.email,
    this.companyName,
    this.status = 'New',
    this.priority = 'medium',
    this.source,
    this.notes,
    this.expectedCloseDate,
    this.nextFollowUpAt,
    this.customer,
  });

  factory LeadModel.fromJson(
    Map<String, dynamic> json, {
    CustomerModel? customer,
  }) {
    return LeadModel(
      id: _requiredId(json),
      title: _required(json, 'title'),
      customerId: _required(json, 'customerId'),
      customerName: customer?.name ?? 'Customer unavailable',
      phoneNumber: customer?.phone ?? 'Phone unavailable',
      email: customer?.email,
      status: _displayStatus(_required(json, 'status')),
      priority: _optional(json['priority']) ?? 'medium',
      source: _displaySource(_optional(json['source'])),
      notes: _optional(json['description']),
      expectedCloseDate: _date(json['expectedCloseDate']),
      customer: customer,
    );
  }

  String get displayName => customerName == 'Customer unavailable'
      ? title
      : customerName;

  String get phoneDisplay => phoneNumber;

  static String _requiredId(Map<String, dynamic> json) {
    final value = json['id'] ?? json['_id'];
    if (value is! String || value.trim().isEmpty) {
      throw const FormatException('The lead response is missing required data.');
    }
    return value;
  }

  static String _required(Map<String, dynamic> json, String key) {
    final value = json[key];
    if (value is! String || value.trim().isEmpty) {
      throw const FormatException('The lead response is missing required data.');
    }
    return value;
  }

  static String? _optional(Object? value) {
    return value is String && value.trim().isNotEmpty ? value : null;
  }

  static DateTime? _date(Object? value) {
    return value is String ? DateTime.tryParse(value) : null;
  }

  static String _displayStatus(String value) {
    return value
        .split('_')
        .map((part) => part.isEmpty ? part : '${part[0].toUpperCase()}${part.substring(1)}')
        .join(' ');
  }

  static String? _displaySource(String? value) {
    if (value == null) return null;
    return _displayStatus(value);
  }
}
