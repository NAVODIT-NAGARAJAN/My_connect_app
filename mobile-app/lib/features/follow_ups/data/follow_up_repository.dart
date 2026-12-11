import '../../../core/constants/api_constants.dart';
import '../../../core/network/api_client.dart';
import '../models/follow_up_model.dart';

class FollowUpPage {
  final List<FollowUpModel> followUps;
  final int page;
  final int limit;
  final int total;
  final int pages;

  const FollowUpPage({
    required this.followUps,
    required this.page,
    required this.limit,
    required this.total,
    required this.pages,
  });

  bool get hasNextPage => page < pages;
}

class FollowUpRepository {
  final ApiClient _apiClient;

  FollowUpRepository({ApiClient? apiClient}) : _apiClient = apiClient ?? ApiClient();

  Future<FollowUpPage> fetchFollowUps({
    int page = 1,
    int limit = 25,
    String? status,
  }) async {
    final response = await _apiClient.get(
      ApiConstants.followUpsPath,
      queryParameters: {
        'page': '$page',
        'limit': '$limit',
        if (status != null && status.isNotEmpty) 'status': _apiStatus(status),
      },
    );
    final rawItems = response['followUps'];
    final rawPagination = response['pagination'];
    if (rawItems is! List || rawPagination is! Map) {
      throw const FormatException('The follow-ups response is missing required data.');
    }
    final items = rawItems
        .whereType<Map>()
        .map((item) => FollowUpModel.fromJson(Map<String, dynamic>.from(item)))
        .toList();
    final pagination = Map<String, dynamic>.from(rawPagination);
    return FollowUpPage(
      followUps: items,
      page: _int(pagination['page'], page),
      limit: _int(pagination['limit'], limit),
      total: _int(pagination['total'], items.length),
      pages: _int(pagination['pages'], items.isEmpty ? 0 : page),
    );
  }

  Future<FollowUpModel> completeFollowUp(
    String id, {
    required String outcome,
  }) async {
    final response = await _apiClient.patch(
      '${ApiConstants.followUpsPath}/$id',
      body: {
        'status': 'completed',
        'outcome': outcome,
      },
    );
    final rawFollowUp = response['followUp'];
    if (rawFollowUp is! Map) {
      throw const FormatException('The follow-up response is missing follow-up data.');
    }
    return FollowUpModel.fromJson(Map<String, dynamic>.from(rawFollowUp));
  }

  static int _int(Object? value, int fallback) {
    return value is num ? value.toInt() : fallback;
  }

  static String _apiStatus(String value) {
    switch (value) {
      case 'pending':
        return 'scheduled';
      case 'inProgress':
        return 'in_progress';
      default:
        return value;
    }
  }
}
