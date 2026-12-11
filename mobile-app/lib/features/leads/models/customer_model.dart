class CustomerModel {
  final String id;
  final String name;
  final String phone;
  final String? email;
  final String? address;
  final String? city;
  final String? state;
  final String? notes;

  const CustomerModel({
    required this.id,
    required this.name,
    required this.phone,
    this.email,
    this.address,
    this.city,
    this.state,
    this.notes,
  });

  factory CustomerModel.fromJson(Map<String, dynamic> json) {
    return CustomerModel(
      id: _requiredId(json),
      name: _required(json, 'name'),
      phone: _required(json, 'phone'),
      email: _optional(json['email']),
      address: _optional(json['address']),
      city: _optional(json['city']),
      state: _optional(json['state']),
      notes: _optional(json['notes']),
    );
  }

  static String _requiredId(Map<String, dynamic> json) {
    final value = json['id'] ?? json['_id'];
    if (value is! String || value.trim().isEmpty) {
      throw const FormatException('The customer response is missing required data.');
    }
    return value;
  }

  static String _required(Map<String, dynamic> json, String key) {
    final value = json[key];
    if (value is! String || value.trim().isEmpty) {
      throw const FormatException('The customer response is missing required data.');
    }
    return value;
  }

  static String? _optional(Object? value) {
    return value is String && value.trim().isNotEmpty ? value : null;
  }
}
