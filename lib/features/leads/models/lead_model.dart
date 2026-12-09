
class LeadModel {
  final String id;
  final String customerName;
  final String phoneNumber;
  final String? email;
  final String? companyName;
  final String status;
  final String? source;
  final String? notes;
  final DateTime? nextFollowUpAt;

  const LeadModel({
    required this.id,
    required this.customerName,
    required this.phoneNumber,
    this.email,
    this.companyName,
    required this.status,
    this.source,
    this.notes,
    this.nextFollowUpAt,
  });
}
