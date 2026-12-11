class EmployeeProfile {
  final String id;
  final String employeeId;
  final String name;
  final String? email;
  final String? phone;
  final String role;
  final String? organizationId;
  final String? branchId;
  final bool isActive;
  final DateTime? lastLoginAt;

  const EmployeeProfile({
    required this.id,
    required this.employeeId,
    required this.name,
    this.email,
    this.phone,
    required this.role,
    this.organizationId,
    this.branchId,
    required this.isActive,
    this.lastLoginAt,
  });

  factory EmployeeProfile.fromJson(Map<String, dynamic> json) {
    return EmployeeProfile(
      id: _requiredString(json, 'id'),
      employeeId: _requiredString(json, 'employeeId'),
      name: _requiredString(json, 'name'),
      email: _optionalString(json['email']),
      phone: _optionalString(json['phone']),
      role: _requiredString(json, 'role'),
      organizationId: _optionalString(json['organizationId']),
      branchId: _optionalString(json['branchId']),
      isActive: json['isActive'] is bool ? json['isActive'] as bool : true,
      lastLoginAt: _dateTime(json['lastLoginAt']),
    );
  }

  static String _requiredString(Map<String, dynamic> json, String key) {
    final value = json[key];
    if (value is! String || value.trim().isEmpty) {
      throw const FormatException('The employee response is missing required data.');
    }
    return value;
  }

  static String? _optionalString(Object? value) {
    return value is String && value.trim().isNotEmpty ? value : null;
  }

  static DateTime? _dateTime(Object? value) {
    return value is String ? DateTime.tryParse(value) : null;
  }
}
