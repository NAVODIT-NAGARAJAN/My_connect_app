import 'dart:async';

import 'package:socket_io_client/socket_io_client.dart' as io;

import '../constants/api_constants.dart';
import '../storage/token_storage.dart';

typedef RealtimeEventHandler = void Function(Map<String, dynamic> payload);

class RealtimeClient {
  final TokenStorage _tokenStorage;
  final String baseUrl;
  io.Socket? _socket;

  final _events = <String, Set<RealtimeEventHandler>>{};
  final _statusController = StreamController<bool>.broadcast();
  final _revokedController = StreamController<String>.broadcast();

  RealtimeClient({
    TokenStorage? tokenStorage,
    this.baseUrl = ApiConstants.baseUrl,
  }) : _tokenStorage = tokenStorage ?? const TokenStorage();

  Stream<bool> get connectionStatus => _statusController.stream;
  Stream<String> get sessionRevoked => _revokedController.stream;

  bool get isConnected => _socket?.connected == true;

  Future<void> connect() async {
    final token = await _tokenStorage.readToken();
    if (token == null || token.isEmpty) return;
    if (_socket?.connected == true) return;

    final socket = io.io(
      baseUrl,
      io.OptionBuilder()
          .setTransports(['websocket', 'polling'])
          .setAuth({'token': token})
          .enableReconnection()
          .setReconnectionAttempts(-1)
          .setReconnectionDelay(500)
          .setReconnectionDelayMax(10000)
          .build(),
    );
    _socket = socket;
    socket.onConnect((_) => _statusController.add(true));
    socket.onDisconnect((_) => _statusController.add(false));
    socket.onConnectError((_) => _statusController.add(false));
    socket.on('session:revoked', (payload) {
      final data = _map(payload);
      _revokedController.add(data['code'] as String? ?? 'SESSION_REVOKED');
    });

    for (final entry in _events.entries) {
      for (final handler in entry.value) {
        socket.on(entry.key, (payload) => handler(_map(payload)));
      }
    }
  }

  void on(String event, RealtimeEventHandler handler) {
    final handlers = _events.putIfAbsent(event, () => <RealtimeEventHandler>{});
    handlers.add(handler);
    _socket?.on(event, (payload) => handler(_map(payload)));
  }

  void off(String event, RealtimeEventHandler handler) {
    final set = _events[event];
    if (set == null) return;
    set.remove(handler);
    if (set.isEmpty) {
      _events.remove(event);
      _socket?.off(event);
    }
  }

  Future<void> disconnect() async {
    _socket?.disconnect();
    _socket = null;
    _statusController.add(false);
  }

  Future<void> dispose() async {
    await disconnect();
    await _statusController.close();
    await _revokedController.close();
  }

  Map<String, dynamic> _map(Object? payload) {
    return payload is Map
        ? Map<String, dynamic>.from(payload)
        : <String, dynamic>{};
  }
}
