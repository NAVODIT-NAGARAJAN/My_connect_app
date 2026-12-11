import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class TokenStorage {
  static const _tokenKey = 'myconnect.accessToken';

  final FlutterSecureStorage _storage;

  const TokenStorage({
    this._storage = const FlutterSecureStorage(),
  });

  Future<String?> readToken() => _storage.read(key: _tokenKey);

  Future<void> writeToken(String token) => _storage.write(
        key: _tokenKey,
        value: token,
      );

  Future<void> clearToken() => _storage.delete(key: _tokenKey);
}
