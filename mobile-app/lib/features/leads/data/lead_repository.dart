import '../../../core/constants/api_constants.dart';
import '../../../core/network/api_client.dart';
import '../models/customer_model.dart';
import '../models/lead_model.dart';

class LeadPage {
  final List<LeadModel> leads;
  final int page;
  final int limit;
  final int total;
  final int pages;

  const LeadPage({
    required this.leads,
    required this.page,
    required this.limit,
    required this.total,
    required this.pages,
  });

  bool get hasNextPage => page < pages;
}

class LeadRepository {
  final ApiClient _apiClient;

  LeadRepository({ApiClient? apiClient}) : _apiClient = apiClient ?? ApiClient();

  Future<LeadPage> fetchLeads({
    int page = 1,
    int limit = 25,
    String? search,
    String? status,
  }) async {
    final response = await _apiClient.get(
      ApiConstants.leadsPath,
      queryParameters: {
        'page': '$page',
        'limit': '$limit',
        if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
        if (status != null && status.isNotEmpty) 'status': _apiStatus(status),
      },
    );
    final rawLeads = response['leads'];
    final pagination = response['pagination'];
    if (rawLeads is! List || pagination is! Map) {
      throw const FormatException('The leads response is missing required data.');
    }

    final leads = <LeadModel>[];
    for (final rawLead in rawLeads) {
      if (rawLead is! Map) continue;
      final leadJson = Map<String, dynamic>.from(rawLead);
      CustomerModel? customer;
      final customerId = leadJson['customerId'];
      if (customerId is String) {
        customer = await _fetchCustomer(customerId);
      }
      leads.add(LeadModel.fromJson(leadJson, customer: customer));
    }

    final paging = Map<String, dynamic>.from(pagination);
    return LeadPage(
      leads: leads,
      page: _int(paging['page'], page),
      limit: _int(paging['limit'], limit),
      total: _int(paging['total'], leads.length),
      pages: _int(paging['pages'], leads.isEmpty ? 0 : page),
    );
  }

  Future<LeadModel> fetchLead(String id) async {
    final response = await _apiClient.get('${ApiConstants.leadsPath}/$id');
    final rawLead = response['lead'];
    if (rawLead is! Map) {
      throw const FormatException('The lead response is missing lead data.');
    }
    final leadJson = Map<String, dynamic>.from(rawLead);
    CustomerModel? customer;
    final customerId = leadJson['customerId'];
    if (customerId is String) customer = await _fetchCustomer(customerId);
    return LeadModel.fromJson(leadJson, customer: customer);
  }

  Future<CustomerModel?> _fetchCustomer(String id) async {
    final response = await _apiClient.get('${ApiConstants.customersPath}/$id');
    final rawCustomer = response['customer'];
    if (rawCustomer is! Map) return null;
    return CustomerModel.fromJson(Map<String, dynamic>.from(rawCustomer));
  }

  static int _int(Object? value, int fallback) {
    return value is num ? value.toInt() : fallback;
  }

  static String _apiStatus(String value) {
    return value.toLowerCase() == 'follow-up'
        ? 'contacted'
        : value.toLowerCase();
  }
}
