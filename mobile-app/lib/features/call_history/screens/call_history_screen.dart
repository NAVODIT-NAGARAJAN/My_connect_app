import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../auth/auth_scope.dart';
import '../../calling/models/call_session_model.dart';
import '../data/call_history_repository.dart';
import '../widgets/call_history_card.dart';
import '../widgets/call_history_filter.dart';
import 'call_history_detail_screen.dart';

class CallHistoryScreen extends StatefulWidget {
  final CallHistoryRepository? repository;

  const CallHistoryScreen({
    super.key,
    this.repository,
  });

  @override
  State<CallHistoryScreen> createState() => _CallHistoryScreenState();
}

class _CallHistoryScreenState extends State<CallHistoryScreen> {
  late final CallHistoryRepository _repository;
  CallHistoryFilterType _selectedFilter = CallHistoryFilterType.all;
  CallHistoryPage? _page;
  String? _errorMessage;
  bool _isLoading = true;
  bool _isLoadingMore = false;
  StreamSubscription<bool>? _connectionSubscription;
  bool _didBindRealtime = false;
  final Set<String> _realtimeEvents = {
    'call:incoming',
    'call:ringing',
    'call:answered',
    'call:completed',
    'call:missed',
    'call:failed',
  };

  @override
  void initState() {
    super.initState();
    _repository = widget.repository ?? CallHistoryRepository();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_didBindRealtime) return;
    _didBindRealtime = true;
    final realtime = AuthScope.of(context).realtimeClient;
    for (final event in _realtimeEvents) {
      realtime.on(event, _onRealtimeEvent);
    }
    _connectionSubscription = realtime.connectionStatus.listen((connected) {
      if (connected && mounted) _loadCalls();
    });
    _loadCalls();
  }

  @override
  void dispose() {
    _connectionSubscription?.cancel();
    if (_didBindRealtime && mounted) {
      final realtime = AuthScope.of(context).realtimeClient;
      for (final event in _realtimeEvents) {
        realtime.off(event, _onRealtimeEvent);
      }
    }
    super.dispose();
  }

  void _onRealtimeEvent(Map<String, dynamic> _) {
    if (mounted) _loadCalls();
  }

  Future<void> _loadCalls({int page = 1}) async {
    if (page == 1) {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });
    } else {
      setState(() => _isLoadingMore = true);
    }

    try {
      final result = await _repository.fetchCalls(
        page: page,
        direction: _direction,
        status: _status,
      );
      if (!mounted) return;
      setState(() {
        _page = page == 1
            ? result
            : CallHistoryPage(
                calls: [...?_page?.calls, ...result.calls],
                page: result.page,
                limit: result.limit,
                total: result.total,
                pages: result.pages,
              );
      });
    } on FormatException {
      if (mounted) setState(() => _errorMessage = 'The server returned invalid call-history data.');
    } catch (error) {
      if (mounted) setState(() => _errorMessage = error.toString());
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _isLoadingMore = false;
        });
      }
    }
  }

  Future<void> _openCallDetails(CallSessionModel call) async {
    await Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => CallHistoryDetailScreen(call: call)),
    );
  }

  String? get _direction {
    switch (_selectedFilter) {
      case CallHistoryFilterType.incoming:
        return 'incoming';
      case CallHistoryFilterType.outgoing:
        return 'outgoing';
      default:
        return null;
    }
  }

  String? get _status {
    switch (_selectedFilter) {
      case CallHistoryFilterType.missed:
        return 'missed';
      case CallHistoryFilterType.failed:
        return 'failed';
      default:
        return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final calls = _page?.calls ?? const <CallSessionModel>[];
    final answered = calls.where((call) => call.status == CallStatus.ended && call.connectedAt != null).length;
    final missed = calls.where((call) => call.status == CallStatus.missed).length;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Call History', style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF2457C5))),
        actions: [IconButton(onPressed: _loadCalls, icon: const Icon(Icons.refresh))],
      ),
      body: SafeArea(child: RefreshIndicator(onRefresh: _loadCalls, child: _buildBody(calls, answered, missed))),
    );
  }

  Widget _buildBody(List<CallSessionModel> calls, int answered, int missed) {
    if (_isLoading && _page == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [SizedBox(height: 260), Center(child: CircularProgressIndicator())],
      );
    }
    if (_errorMessage != null && _page == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 160),
          const Icon(Icons.cloud_off, size: 52, color: Color(0xFF98A2B3)),
          const SizedBox(height: 16),
          const Text('Call history unavailable', textAlign: TextAlign.center, style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          Text(_errorMessage!, textAlign: TextAlign.center),
          const SizedBox(height: 20),
          ElevatedButton(onPressed: _loadCalls, child: const Text('Retry')),
        ],
      );
    }

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(20),
      children: [
        const Text('Call Overview', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
        const SizedBox(height: 14),
        Row(children: [
          Expanded(child: _summary('Total Calls', calls.length, Icons.history, const Color(0xFF2457C5))),
          const SizedBox(width: 10),
          Expanded(child: _summary('Answered', answered, Icons.phone_in_talk_outlined, const Color(0xFF16A36A))),
          const SizedBox(width: 10),
          Expanded(child: _summary('Missed', missed, Icons.phone_missed_outlined, const Color(0xFFDC2626))),
        ]),
        const SizedBox(height: 28),
        const Text('Recent Calls', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
        const SizedBox(height: 14),
        CallHistoryFilter(
          selectedFilter: _selectedFilter,
          onFilterChanged: (filter) {
            setState(() => _selectedFilter = filter);
            _loadCalls();
          },
        ),
        const SizedBox(height: 20),
        if (calls.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 80),
            child: Column(children: [Icon(Icons.history, size: 55, color: Color(0xFF98A2B3)), SizedBox(height: 16), Text('No Call History Yet')]),
          )
        else
          ...calls.map((call) => CallHistoryCard(call: call, onTap: () => _openCallDetails(call))),
        if (_page?.hasNextPage == true)
          OutlinedButton(
            onPressed: _isLoadingMore ? null : () => _loadCalls(page: (_page?.page ?? 0) + 1),
            child: _isLoadingMore ? const CircularProgressIndicator() : const Text('Load more'),
          ),
      ],
    );
  }

  Widget _summary(String title, int value, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14), border: Border.all(color: const Color(0xFFE4E7EC))),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Icon(icon, color: color, size: 23), const SizedBox(height: 10), Text('$value', style: const TextStyle(fontSize: 23, fontWeight: FontWeight.bold)), const SizedBox(height: 3), Text(title, style: const TextStyle(fontSize: 11, color: Color(0xFF667085)))]),
    );
  }
}
