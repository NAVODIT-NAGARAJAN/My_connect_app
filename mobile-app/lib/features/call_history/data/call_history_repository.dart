import '../../../core/constants/api_constants.dart';
import '../../../core/network/api_client.dart';
import '../../calling/models/call_session_model.dart';

class CallHistoryPage {
  final List<CallSessionModel> calls;
  final int page;
  final int limit;
  final int total;
  final int pages;

  const CallHistoryPage({
    required this.calls,
    required this.page,
    required this.limit,
    required this.total,
    required this.pages,
  });

  bool get hasNextPage => page < pages;
}

class CallHistoryRepository {
  final ApiClient _apiClient;

  CallHistoryRepository({ApiClient? apiClient}) : _apiClient = apiClient ?? ApiClient();

  Future<CallHistoryPage> fetchCalls({
    int page = 1,
    int limit = 25,
    String? direction,
    String? status,
  }) async {
    final queryParameters = <String, String>{
      'page': '$page',
      'limit': '$limit',
    };
    if (direction != null) queryParameters['direction'] = direction;
    if (status != null) queryParameters['status'] = status;

    final response = await _apiClient.get(
      ApiConstants.callLogsPath,
      queryParameters: queryParameters,
    );
    final rawCalls = response['callLogs'];
    final rawPagination = response['pagination'];
    if (rawCalls is! List || rawPagination is! Map) {
      throw const FormatException('The call-history response is missing required data.');
    }
    final calls = rawCalls
        .whereType<Map>()
        .map((item) => CallSessionModel.fromCallLogJson(Map<String, dynamic>.from(item)))
        .toList();
    final pagination = Map<String, dynamic>.from(rawPagination);
    return CallHistoryPage(
      calls: calls,
      page: _int(pagination['page'], page),
      limit: _int(pagination['limit'], limit),
      total: _int(pagination['total'], calls.length),
      pages: _int(pagination['pages'], calls.isEmpty ? 0 : page),
    );
  }

  Future<CallSessionModel> fetchCall(String id) async {
    final response = await _apiClient.get('${ApiConstants.callLogsPath}/$id');
    final rawCall = response['callLog'];
    if (rawCall is! Map) {
      throw const FormatException('The call-history response is missing call data.');
    }
    return CallSessionModel.fromCallLogJson(Map<String, dynamic>.from(rawCall));
  }

  static int _int(Object? value, int fallback) {
    return value is num ? value.toInt() : fallback;
  }
}
