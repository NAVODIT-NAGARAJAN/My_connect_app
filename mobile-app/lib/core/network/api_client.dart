import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../constants/api_constants.dart';
import '../storage/token_storage.dart';
import 'api_exception.dart';

typedef UnauthorizedHandler = FutureOr<void> Function();
typedef TokenReader = Future<String?> Function();

class ApiClient {
  final http.Client _httpClient;
  final TokenStorage _tokenStorage;
  final String baseUrl;
  final Duration timeout;
  final UnauthorizedHandler? onUnauthorized;
  final TokenReader? tokenReader;

  ApiClient({
    http.Client? httpClient,
    TokenStorage? tokenStorage,
    this.baseUrl = ApiConstants.baseUrl,
    this.timeout = ApiConstants.requestTimeout,
    this.onUnauthorized,
    this.tokenReader,
  })  : _httpClient = httpClient ?? http.Client(),
        _tokenStorage = tokenStorage ?? const TokenStorage();

  Future<Map<String, dynamic>> get(
    String path, {
    Map<String, String>? queryParameters,
  }) {
    return _request(
      method: 'GET',
      path: path,
      queryParameters: queryParameters,
    );
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Object? body,
  }) {
    return _request(method: 'POST', path: path, body: body);
  }

  Future<Map<String, dynamic>> patch(
    String path, {
    Object? body,
  }) {
    return _request(method: 'PATCH', path: path, body: body);
  }

  Future<Map<String, dynamic>> put(
    String path, {
    Object? body,
  }) {
    return _request(method: 'PUT', path: path, body: body);
  }

  Future<Map<String, dynamic>> delete(
    String path, {
    Object? body,
  }) {
    return _request(method: 'DELETE', path: path, body: body);
  }

  Future<Map<String, dynamic>> _request({
    required String method,
    required String path,
    Map<String, String>? queryParameters,
    Object? body,
  }) async {
    final uri = _buildUri(path, queryParameters);
    final token = await (tokenReader?.call() ?? _tokenStorage.readToken());
    final headers = <String, String>{
      HttpHeaders.acceptHeader: 'application/json',
    };

    if (body != null) {
      headers[HttpHeaders.contentTypeHeader] = 'application/json';
    }
    if (token != null && token.isNotEmpty) {
      headers[HttpHeaders.authorizationHeader] = 'Bearer $token';
    }

    try {
      final request = http.Request(method, uri)..headers.addAll(headers);
      if (body != null) {
        request.body = jsonEncode(body);
      }

      final streamedResponse = await _httpClient.send(request).timeout(timeout);
      final response = await http.Response.fromStream(streamedResponse);
      return await _decodeResponse(response);
    } on TimeoutException {
      throw const ApiException(
        kind: ApiExceptionKind.timeout,
        message: 'The request timed out. Check your connection and try again.',
      );
    } on SocketException {
      throw const ApiException(
        kind: ApiExceptionKind.network,
        message: 'Unable to connect to MY CONNECT. Check your network.',
      );
    } on http.ClientException {
      throw const ApiException(
        kind: ApiExceptionKind.network,
        message: 'Unable to connect to MY CONNECT. Check your network.',
      );
    }
  }

  Uri _buildUri(String path, Map<String, String>? queryParameters) {
    final normalizedBase = baseUrl.replaceFirst(RegExp(r'/$'), '');
    final normalizedPath = path.startsWith('/') ? path : '/$path';
    final uri = Uri.parse('$normalizedBase$normalizedPath');

    return queryParameters == null
        ? uri
        : uri.replace(queryParameters: {
            ...uri.queryParameters,
            ...queryParameters,
          });
  }

  Future<Map<String, dynamic>> _decodeResponse(http.Response response) async {
    final decoded = _decodeJson(response.body);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (decoded is! Map<String, dynamic>) {
        throw const ApiException(
          kind: ApiExceptionKind.invalidResponse,
          message: 'The server returned an unexpected response.',
        );
      }
      return decoded;
    }

    final message = decoded is Map<String, dynamic> && decoded['message'] is String
        ? decoded['message'] as String
        : 'The server could not complete the request.';
    final code = decoded is Map<String, dynamic> && decoded['code'] is String
        ? decoded['code'] as String
        : null;
    final details = decoded is Map<String, dynamic> && decoded['details'] is List
        ? List<Object?>.from(decoded['details'] as List)
        : const <Object?>[];

    final exception = ApiException(
      kind: _kindForStatus(response.statusCode),
      statusCode: response.statusCode,
      message: message,
      code: code,
      details: details,
    );

    if (exception.isUnauthorized) {
      await onUnauthorized?.call();
    }

    throw exception;
  }

  Object? _decodeJson(String body) {
    if (body.trim().isEmpty) return null;
    try {
      return jsonDecode(body);
    } on FormatException {
      return null;
    }
  }

  ApiExceptionKind _kindForStatus(int statusCode) {
    switch (statusCode) {
      case 400:
        return ApiExceptionKind.validation;
      case 401:
        return ApiExceptionKind.unauthorized;
      case 403:
        return ApiExceptionKind.forbidden;
      case 404:
        return ApiExceptionKind.notFound;
      case 409:
        return ApiExceptionKind.conflict;
      case 429:
        return ApiExceptionKind.rateLimited;
      default:
        return statusCode >= 500
            ? ApiExceptionKind.server
            : ApiExceptionKind.invalidResponse;
    }
  }

  void close() => _httpClient.close();
}
