import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:my_connect_mobile/core/network/api_client.dart';
import 'package:my_connect_mobile/core/network/api_exception.dart';

class _HandlerClient extends http.BaseClient {
  final FutureOr<http.Response> Function(http.BaseRequest request) handler;

  _HandlerClient(this.handler);

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    final response = await handler(request);
    return http.StreamedResponse(
      Stream.value(response.bodyBytes),
      response.statusCode,
      headers: response.headers,
      request: request,
      reasonPhrase: response.reasonPhrase,
    );
  }
}

void main() {
  test('adds the stored bearer token and decodes a successful response', () async {
    late http.BaseRequest capturedRequest;

    final client = ApiClient(
      baseUrl: 'https://api.example.test/',
      httpClient: _HandlerClient((request) {
        capturedRequest = request;
        return http.Response('{"ok":true}', 200);
      }),
      tokenReader: () async => 'test-token',
    );

    final response = await client.get(
      '/api/example',
      queryParameters: {'page': '2'},
    );

    expect(response['ok'], isTrue);
    expect(capturedRequest.url.toString(), 'https://api.example.test/api/example?page=2');
    expect(capturedRequest.headers['authorization'], 'Bearer test-token');
    expect(capturedRequest.headers['accept'], 'application/json');
  });

  test('maps backend validation errors without hiding the message', () async {
    final client = ApiClient(
      httpClient: _HandlerClient((_) => http.Response(
            '{"message":"title is required.","code":"VALIDATION_ERROR","details":["title"]}',
            400,
          )),
      tokenReader: () async => null,
    );

    await expectLater(
      client.post('/api/leads', body: {'title': ''}),
      throwsA(
        isA<ApiException>()
            .having((error) => error.kind, 'kind', ApiExceptionKind.validation)
            .having((error) => error.message, 'message', 'title is required.')
            .having((error) => error.code, 'code', 'VALIDATION_ERROR'),
      ),
    );
  });

  test('invokes the unauthorized handler for an expired session', () async {
    var unauthorized = false;
    final client = ApiClient(
      httpClient: _HandlerClient((_) => http.Response(
            '{"message":"Token has expired.","code":"TOKEN_EXPIRED"}',
            401,
          )),
      onUnauthorized: () => unauthorized = true,
      tokenReader: () async => 'expired-token',
    );

    await expectLater(client.get('/api/auth/me'), throwsA(isA<ApiException>()));
    expect(unauthorized, isTrue);
  });
}
