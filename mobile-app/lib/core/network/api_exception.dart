enum ApiExceptionKind {
  network,
  timeout,
  unauthorized,
  forbidden,
  notFound,
  validation,
  conflict,
  rateLimited,
  server,
  invalidResponse,
}

class ApiException implements Exception {
  final ApiExceptionKind kind;
  final int? statusCode;
  final String message;
  final String? code;
  final List<Object?> details;

  const ApiException({
    required this.kind,
    required this.message,
    this.statusCode,
    this.code,
    this.details = const [],
  });

  bool get isUnauthorized => kind == ApiExceptionKind.unauthorized;

  @override
  String toString() {
    final status = statusCode == null ? '' : ' ($statusCode)';
    return 'ApiException$status: $message';
  }
}
